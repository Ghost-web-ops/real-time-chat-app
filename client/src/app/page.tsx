// client/app/page.tsx
"use client";

import { useEffect, useState, useRef, FormEvent } from "react";
import { io, Socket } from "socket.io-client";
import toast, { Toaster } from "react-hot-toast";
import axios from "axios";
import { Eye, EyeOff } from "lucide-react"; // 1. استيراد الأيقونات

type Message = {
  id: number | string;
  text: string;
  author: {
    username: string;
  };
  createdAt: string;
  authorId: string;
  recipientId: string | null;
  roomName: string | null;
};
type User = { id: string; username: string };

export default function Home() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<User[]>([]);

  const [activeChat, setActiveChat] = useState<{
    type: "room" | "dm";
    id: string;
    name: string;
  } | null>(null);
  const [roomInput, setRoomInput] = useState("");
  const [currentMessage, setCurrentMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoginView, setIsLoginView] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true); // حالة تحميل أولية
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [view, setView] = useState<"login" | "register" | "forgot">("login");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const url = isLoginView ? "/api/auth/login" : "/api/auth/register";
    const body = isLoginView
      ? { email, password }
      : { username, email, password };

    try {
      const response = await axios.post(`http://localhost:4000${url}`, body);
      if (response.data.token) {
        toast.success("Login successful!");
        localStorage.setItem("chat_token", response.data.token);
        setToken(response.data.token);
      } else if (response.status === 201) {
        toast.success("Registration successful! Please log in.");
        setView("login");
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error("An error occurred.");
      }
    }
  };
  // دالة جديدة لطلب إعادة تعيين كلمة المرور
  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const response = await axios.post(
        "http://localhost:4000/api/auth/forgot-password",
        { email }
      );
      toast.success(response.data.message);
      setView("login"); // الرجوع لواجهة الدخول بعد إرسال الطلب
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error("An error occurred.");
      }
    }
  };

  useEffect(() => {
    const storedToken = localStorage.getItem("chat_token");
    if (storedToken) {
      setToken(storedToken);
    } else {
      setIsLoading(false); // إذا لم يكن هناك توكن، توقف عن التحميل
    }
  }, []);

  useEffect(() => {
    if (token) {
      const fetchUser = async () => {
        try {
          const res = await axios.get(
            "http://localhost:4000/api/auth/profile",
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          setCurrentUser(res.data.user);
        } catch {
          handleLogout();
        } finally {
          setIsLoading(false); // توقف عن التحميل بعد جلب المستخدم
        }
      };
      fetchUser();

      const newSocket = io("http://localhost:4000", { auth: { token } });
      setSocket(newSocket);

      return () => {
        newSocket.disconnect();
      };
    }
  }, [token]);

  // This useEffect handles all socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (newMessage: Message) => {
      const currentUserId = currentUser?.id;

      // Room messages
      if (
        activeChat?.type === "room" &&
        newMessage.roomName === activeChat.id
      ) {
        setMessages((prev) => [...prev, newMessage]);
      }

      // Direct messages (both directions)
      if (
        activeChat?.type === "dm" &&
        ((newMessage.authorId === currentUserId &&
          newMessage.recipientId === activeChat.id) ||
          (newMessage.authorId === activeChat.id &&
            newMessage.recipientId === currentUserId))
      ) {
        setMessages((prev) => [...prev, newMessage]);
      }
    };

    socket.on("receiveMessage", handleNewMessage);
    socket.on("receiveDirectMessage", handleNewMessage);

    socket.on(
      "chatHistory",
      (history: {
        chatType: "room" | "dm";
        id: string;
        messages: Message[];
      }) => {
        if (activeChat?.id === history.id) {
          setMessages(history.messages);
        }
      }
    );

    socket.on("updateUserList", (users: User[]) => {
      setOnlineUsers(users);
    });

    socket.on("userTyping", (username: string) => {
      if (username !== currentUser?.username) {
        setTypingUsers((prev) => [...new Set([...prev, username])]);
      }
    });

    socket.on("userStoppedTyping", (username: string) => {
      setTypingUsers((prev) => prev.filter((u) => u !== username));
    });

    return () => {
      socket.off("receiveMessage", handleNewMessage);
      socket.off("receiveDirectMessage", handleNewMessage);
      socket.off("chatHistory");
      socket.off("updateUserList");
      socket.off("userTyping");
      socket.off("userStoppedTyping");
    };
  }, [socket, activeChat, currentUser]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const selectRoom = (roomName: string) => {
    if (roomName.trim() && socket) {
      setActiveChat({ type: "room", id: roomName, name: `Room: ${roomName}` });
      setMessages([]);
      socket.emit("joinRoom", roomName);
    }
  };

 const selectDirectMessage = (partner: User) => {
  // هذا السطر سيكشف لنا المشكلة
  console.log("User clicked:", partner); 

  if (partner && partner.id !== currentUser?.id && socket) {
    setActiveChat({
      type: "dm",
      id: partner.id,
      name: `DM with ${partner.username}`,
    });
    setMessages([]);
    socket.emit("requestDirectMessageHistory", partner.id);
  }
};

  const handleSendMessage = () => {
    if (currentMessage.trim() && activeChat && socket) {
      if (activeChat.type === "room") {
        socket.emit("sendMessage", {
          roomName: activeChat.id,
          message: currentMessage,
        });
      } else {
        socket.emit("sendDirectMessage", {
          recipientId: activeChat.id,
          message: currentMessage,
        });
      }
      setCurrentMessage("");
    }
  };

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem("chat_token");
    setSocket(null);
    setCurrentUser(null);
    setActiveChat(null);
    setMessages([]);
  };
  // عرض شاشة تحميل أولية
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        Loading...
      </div>
    );
  }

  // If no token or no currentUser -> show auth form
  if (!token || !currentUser) {
    return (
      <>
        <Toaster />
        <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
          <div className="w-full max-w-sm p-8 space-y-6 bg-gray-800 rounded-lg shadow-md">
            {/* نموذج نسيت كلمة المرور */}
            {view === "forgot" && (
              <>
                <h1 className="text-3xl font-bold text-center">
                  Reset Password
                </h1>
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                    className="w-full px-4 py-2 text-white bg-gray-700 border border-gray-600 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="w-full px-4 py-2 font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Send Reset Link
                  </button>
                </form>
                <p className="text-sm text-center">
                  <button
                    onClick={() => setView("login")}
                    className="font-medium text-blue-400 hover:underline"
                  >
                    Back to Login
                  </button>
                </p>
              </>
            )}

            {/* نموذج الدخول والتسجيل */}
            {view !== "forgot" && (
              <>
                <h1 className="text-3xl font-bold text-center">
                  {view === "login" ? "Login" : "Register"}
                </h1>
                <form onSubmit={handleSubmit} className="space-y-4">
                  {view === "register" && (
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Username"
                      required
                      className="w-full px-4 py-2 text-white bg-gray-700 border border-gray-600 rounded-lg"
                    />
                  )}
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    required
                    className="w-full px-4 py-2 text-white bg-gray-700 border border-gray-600 rounded-lg"
                  />
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      required
                      className="w-full px-4 py-2 text-white bg-gray-700 border border-gray-600 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="w-full px-4 py-2 font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    {view === "login" ? "Login" : "Register"}
                  </button>
                </form>
                <div className="text-sm text-center">
                  {view === "login" && (
                    <button
                      type="button"
                      onClick={() => setView("forgot")} // <-- The fix is here
                      className="font-medium text-gray-400 hover:text-blue-400 hover:underline"
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <p className="text-sm text-center text-gray-400">
                  {view === "login"
                    ? "Don't have an account?"
                    : "Already have an account?"}
                  <button
                    type="button"
                    onClick={() =>
                      setView(view === "login" ? "register" : "login")
                    }
                    className="font-medium text-blue-400 hover:underline ml-1"
                  >
                    {view === "login" ? "Register" : "Login"}
                  </button>
                </p>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  // Main chat UI
  return (
    <div className="flex h-screen bg-gray-900 text-white">
      <Toaster />
      <aside className="w-72 bg-gray-800 p-4 flex flex-col border-r border-gray-700">
        <div className="mb-4">
          <h2 className="text-lg font-bold">Welcome, {currentUser.username}</h2>
        </div>
        <div>
          <h3 className="text-md font-bold mb-2 text-gray-400">Rooms</h3>
          <div className="flex gap-2 mb-4">
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value)}
              placeholder="New room..."
              className="flex-1 px-3 py-1 text-sm text-white bg-gray-700 border border-gray-600 rounded-lg focus:outline-none"
            />
            <button
              onClick={() => selectRoom(roomInput)}
              className="px-3 py-1 text-sm font-bold text-white bg-green-600 rounded-lg hover:bg-green-700"
            >
              Join
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <h3 className="text-md font-bold mb-2 text-gray-400">Online Users</h3>
          <ul className="space-y-1">
  {onlineUsers
    .filter((u) => String(u.id) !== String(currentUser?.id))
    .map((user, idx) => (
      <li
        key={user.id ? String(user.id) : `user-${idx}`} // أفضل: user.id إذا موجود، وإلا fallback مستقر مع index
        onClick={() => selectDirectMessage(user)}
        className={`cursor-pointer p-2 rounded-md text-sm ${
          activeChat?.type === "dm" && activeChat.id === String(user.id)
            ? "bg-blue-600 font-bold"
            : "hover:bg-gray-700"
        }`}
      >
        {user.username}
      </li>
    ))}
</ul>
        </div>
        <button
          onClick={handleLogout}
          className="mt-auto w-full px-4 py-2 text-sm font-bold text-white bg-red-600 rounded-lg hover:bg-red-700"
        >
          Logout
        </button>
      </aside>

      <div className="flex flex-col flex-1">
        <header className="p-4 bg-gray-800 shadow-md border-b border-gray-700">
          <h1 className="text-xl font-bold">
            {activeChat
              ? `Chatting in ${activeChat.name}`
              : "Select a chat from the sidebar"}
          </h1>
        </header>

        <main className="flex-1 p-4 overflow-y-auto">
          <div className="space-y-4">
            {messages.map((msg) => (
              <div
                 key={msg.id ? String(msg.id) : `${msg.author.username}-${msg.createdAt}`} // افتح بديل مستقر بدلاً من Math.random()
                className={`flex items-start gap-3 ${
                  msg.author.username === currentUser.username
                    ? "justify-end"
                    : ""
                }`}
              >
                <div
                  className={`flex flex-col max-w-lg ${
                    msg.author.username === currentUser.username
                      ? "items-end"
                      : "items-start"
                  }`}
                >
                  <p className="font-bold text-sm text-blue-400">
                    {msg.author.username}
                  </p>
                  <div
                    className={`p-3 rounded-lg ${
                      msg.author.username === currentUser.username
                        ? "bg-blue-600"
                        : "bg-gray-700"
                    }`}
                  >
                    <p>{msg.text}</p>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(msg.createdAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </main>

        <footer className="p-4 bg-gray-800">
          <div className="flex gap-2">
            <input
              disabled={!activeChat}
              type="text"
              value={currentMessage}
              onChange={(e) => setCurrentMessage(e.target.value)}
              placeholder={
                activeChat ? "Type a message..." : "Select a chat to start"
              }
              className="disabled:opacity-50 flex-1 px-4 py-2 text-white bg-gray-700 border border-gray-600 rounded-lg focus:outline-none"
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
            />
            <button
              disabled={!activeChat}
              onClick={handleSendMessage}
              className="disabled:opacity-50 px-6 py-2 font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Send
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
