import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/db";

export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

export function generateResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function issuePasswordResetToken(userId: string): Promise<string> {
  const token = generateResetToken();
  const now = new Date();
  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: now },
    }),
    prisma.passwordResetToken.create({
      data: {
        tokenHash: hashResetToken(token),
        userId,
        expiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MS),
      },
    }),
  ]);
  return token;
}

export async function consumePasswordResetToken(token: string): Promise<User | null> {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    include: { user: true },
  });
  if (!record || record.usedAt || record.expiresAt <= new Date() || !record.user.active) {
    return null;
  }

  const now = new Date();
  const claimed = await prisma.passwordResetToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: now },
  });
  if (claimed.count !== 1) return null;

  await prisma.passwordResetToken.updateMany({
    where: { userId: record.userId, usedAt: null },
    data: { usedAt: now },
  });
  return record.user;
}
