// src/api/services/user.service.ts

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
import { User } from "@prisma/client";
import { Resend } from 'resend';
import crypto from 'crypto';

const resend = new Resend(process.env.RESEND_API_KEY);
// The "chef" for registering a user
export async function registerNewUser(userData: any): Promise<Omit<User, 'password'>> {
  const { username, email, password } = userData;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new Error("User with this email already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = await prisma.user.create({
    data: { username, email, password: hashedPassword },
    select: {
      id: true,
      username: true,
      email: true,
      createdAt: true,
      // You can add other fields here if you want them returned
    },
  });

  return newUser;
}

// The "chef" for logging in a user
export async function loginExistingUser(loginData: any): Promise<string> {
  const { email, password } = loginData;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, password: true },
  });

  if (!user) {
    throw new Error("Invalid credentials");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new Error("Invalid credentials");
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Server misconfigured. JWT_SECRET is missing.");
  }

  const token = jwt.sign({ userId: user.id }, secret, { expiresIn: "7d" });
  return token;
}
export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // لا تخبر المستخدم إذا كان البريد موجودًا أم لا لأسباب أمنية
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 3600000); // صالح لمدة ساعة واحدة

  await prisma.passwordResetToken.create({
    data: {
      token,
      expiresAt,
      userId: user.id,
    },
  });

  const resetLink = `http://localhost:3000/reset-password?token=${token}`;
  const emailHtml = `
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #ddd; padding: 20px; border-radius: 10px;">
      <h2 style="color: #333;">Password Reset Request</h2>
      <p>Hello ${user.username},</p>
      <p>We received a request to reset your password. Click the button below to set a new one.</p>
      <p style="text-align: center; margin: 20px 0;">
        <a href="${resetLink}" style="background-color: #007bff; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px;">Reset Your Password</a>
      </p>
      <p>This link is valid for 1 hour. If you did not make this request, please ignore this email.</p>
      <hr style="border: none; border-top: 1px solid #eee;" />
      <p style="font-size: 12px; color: #888;">Thanks,<br/>The Chat App Team</p>
    </div>
  `;
  // --- End of the template ---

  await resend.emails.send({
    from: 'onboarding@resend.dev', // This is Resend's default sending email
    to: email,
    subject: 'Your Password Reset Link for Chat App',
    html: emailHtml, // Use the new HTML template here
  });
}

export async function resetPassword(token: string, newPassword: string) {
    const resetToken = await prisma.passwordResetToken.findUnique({
        where: { token },
    });

    if (!resetToken || resetToken.expiresAt < new Date()) {
        throw new Error("Invalid or expired password reset token");
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
        where: { id: resetToken.userId },
        data: { password: hashedPassword },
    });

    // حذف التوكن بعد استخدامه
    await prisma.passwordResetToken.delete({ where: { id: resetToken.id } });
}