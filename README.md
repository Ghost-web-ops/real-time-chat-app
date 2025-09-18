# Real-time Chat Application 🚀

A full-stack, real-time chat application built with a modern technology stack. This project features user authentication, chat rooms, direct messaging, typing indicators, and a persistent message history.

**Live Demo:**

* **Frontend (Client):** [Your Vercel App URL Here]
* **Backend API:** [Your Render App URL Here]

---

## ✨ Key Features

* **Secure User Authentication:** Register and Login with JWT.
* **Password Recovery:** "Forgot Password" flow with email verification.
--   **Chat Rooms:** Users can create and join public chat rooms.
* **Direct Messaging:** Users can have private one-on-one conversations.
* **Real-time Experience:** Features like "online users list" and "typing indicators".
* **Persistent History:** Messages are saved to a PostgreSQL database.
* **Professional Architecture:** Built with a monorepo structure and a clean separation of concerns (Routes, Controllers, Services).

---

### 🛠️ Tech Stack

* **Frontend:** Next.js, React, TypeScript, Tailwind CSS, Socket.io-client, Axios
* **Backend:** Node.js, Express.js, TypeScript, Socket.io
* **Database:** PostgreSQL + Prisma (ORM)
* **Validation:** Zod
* **Deployment:** Vercel (Client), Render (Server & DB)

---

### 🚀 Getting Started

To run this project locally, follow these steps:

1. **Clone the repository**

    ```bash
    git clone [Your GitHub Repo URL]
    cd real-time-chat-app
    ```

2. **Install dependencies from the root**

    ```bash
    npm install
    ```

3. **Set up environment variables**
    * Create a `.env` file inside the `server` directory.
    * Add your `DATABASE_URL`, `JWT_SECRET`, and `RESEND_API_KEY`.

4. **Run database migrations and seed**

    ```bash
    # Go to the server directory to run prisma commands
    cd server
    npx prisma migrate dev
    npx prisma db seed
    cd .. 
    ```

5. **Start the development servers**

    ```bash
    npm run dev
    ```

    The client will be available at `http://localhost:3000` and the server at `http://localhost:4000`.
