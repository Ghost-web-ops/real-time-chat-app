// server/src/middlewares/auth.socket.ts

import { Socket } from 'socket.io';
import jwt from 'jsonwebtoken';

// تعريف نوع البيانات التي سنضيفها للـ socket
export interface AuthSocket extends Socket {
  userId?: string | undefined;
}

export const authSocketMiddleware = (socket: AuthSocket, next: (err?: Error) => void) => {
  const token = socket.handshake.auth.token;

  if (!token) {
    return next(new Error('Authentication error: No token provided'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: string };
    socket.userId = payload.userId; // ضع قيمة الـ userId في الـ socket
    next();
  } catch (err) {
    return next(new Error('Authentication error: Invalid token'));
  }
};