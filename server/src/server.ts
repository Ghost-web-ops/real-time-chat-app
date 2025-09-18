// server/src/index.ts

import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import {
  authSocketMiddleware,
  AuthSocket,
} from "./api/middlewares/auth.socket";
import authRoutes from "./api/routes/auth.routes";

dotenv.config();
const prisma = new PrismaClient();
const app = express();
const httpServer = createServer(app);

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);

const io = new Server(httpServer, {
  cors: { origin: "*" },
});

// This map will now store the full user object with the ID
const onlineUsers = new Map<string, { id: string; username: string; socketId: string }>();

const updateOnlineUsers = () => {
  // We send the array of user objects directly
  io.emit("updateUserList", Array.from(onlineUsers.values()));
};

io.use(authSocketMiddleware);

io.on("connection", async (socket: AuthSocket) => {
  const userId = socket.userId as string;
  // Select both the id and the username
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true },
  });

  if (user) {
    // Store the full user object in the map, including socketId
    onlineUsers.set(userId, { id: user.id, username: user.username, socketId: socket.id });
    console.log(`User connected: ${user.username} (${userId})`);
    updateOnlineUsers();
  }

  socket.on("joinRoom", async (roomName) => {
    socket.join(roomName);
    const history = await prisma.message.findMany({
      where: { roomName },
      orderBy: { createdAt: "asc" },
      include: { author: { select: { username: true } } },
    });
    socket.emit("chatHistory", {
      chatType: "room",
      id: roomName,
      messages: history,
    });
  });

  socket.on("requestDirectMessageHistory", async (partnerId: string) => {
    const history = await prisma.message.findMany({
      where: {
        roomName: null,
        OR: [
          { authorId: userId, recipientId: partnerId },
          { authorId: partnerId, recipientId: userId },
        ],
      },
      orderBy: { createdAt: "asc" },
      include: { author: { select: { username: true } } },
    });
    socket.emit("chatHistory", {
      chatType: "dm",
      id: partnerId,
      messages: history,
    });
  });

  socket.on("sendMessage", async ({ roomName, message }) => {
    const savedMessage = await prisma.message.create({
      data: { text: message, roomName, authorId: userId },
      include: { author: { select: { username: true } } },
    });
    io.to(roomName).emit("receiveMessage", savedMessage);
  });

  socket.on("sendDirectMessage", async ({ recipientId, message }) => {
    const savedMessage = await prisma.message.create({
      data: { text: message, authorId: userId, recipientId: recipientId },
      include: { author: { select: { username: true } } },
    });

    const recipientSocketId = Array.from(onlineUsers.values()).find(u => u.id === recipientId);
    if (recipientSocketId) {
      // Find the correct socket.id from the map
      const targetSocketId = Array.from(onlineUsers.entries()).find(entry => entry[0] === recipientId)?.[1].socketId;
      if (targetSocketId) {
        io.to(targetSocketId).emit("receiveDirectMessage", savedMessage);
      }
    }
    socket.emit("receiveDirectMessage", savedMessage);
  });

  socket.on("disconnect", () => {
    onlineUsers.delete(userId);
    updateOnlineUsers();
    console.log(`User disconnected: ${userId}`);
  });
});

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});