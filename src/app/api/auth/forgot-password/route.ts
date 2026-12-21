import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { json, handleRouteError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { rateLimit, ipFromRequest } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation";
import { issuePasswordResetToken } from "@/lib/password-reset";
import { escapeHtml, sanitizeHeader, sendNotificationMail } from "@/lib/mail";
import { logActivity } from "@/lib/audit";

export const runtime = "nodejs";

const WINDOW_MS = 15 * 60 * 1000;
const GENERIC_MESSAGE =
  "If that email belongs to an active admin account, a reset link has been sent.";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);

    const ip = ipFromRequest(req);
    const ipLimit = rateLimit(`password-forgot:ip:${ip}`, 5, WINDOW_MS);
    if (!ipLimit.allowed) {
      return json({ ok: false, error: "Too many requests. Please try again later." }, 429);
    }

    const body = await req.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Enter a valid email address.", issues: parsed.error.issues },
        422,
      );
    }

    const email = parsed.data.email.toLowerCase();
    const emailLimit = rateLimit(`password-forgot:email:${email}`, 3, WINDOW_MS);
    if (!emailLimit.allowed) {
      return json({ ok: false, error: "Too many requests. Please try again later." }, 429);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.active) {
      const token = await issuePasswordResetToken(user.id);
      const origin = new URL(req.url).origin;
      const link = `${origin}/admin/reset-password?token=${encodeURIComponent(token)}`;
      const safeName = escapeHtml(user.name || "there");
      const safeLink = escapeHtml(link);

      await sendNotificationMail({
        to: user.email,
        subject: sanitizeHeader("Reset your ADAPT admin password", "Reset your password"),
        text: [
          `Hi ${user.name || "there"},`,
          "",
          "Use the link below to reset your ADAPT Management Platform password.",
          "This link expires in 30 minutes and can only be used once.",
          "",
          link,
          "",
          "If you did not request this, you can ignore this email.",
        ].join("\n"),
        html: [
          `<p>Hi ${safeName},</p>`,
          `<p>Use the link below to reset your ADAPT Management Platform password.</p>`,
          `<p>This link expires in 30 minutes and can only be used once.</p>`,
          `<p><a href="${safeLink}">Reset password</a></p>`,
          `<p>If you did not request this, you can ignore this email.</p>`,
        ].join(""),
      });

      await logActivity({
        action: "auth.password_reset_requested",
        userId: user.id,
        meta: { email },
        ip,
      });
    }

    return json({ ok: true, message: GENERIC_MESSAGE });
  } catch (err) {
    return handleRouteError(err);
  }
}
