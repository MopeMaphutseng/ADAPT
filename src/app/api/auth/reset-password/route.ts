import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, json, handleRouteError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { rateLimit, ipFromRequest } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/password";
import { consumePasswordResetToken } from "@/lib/password-reset";
import { logActivity } from "@/lib/audit";

export const runtime = "nodejs";

const WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);

    const ip = ipFromRequest(req);
    const rl = rateLimit(`password-reset:ip:${ip}`, 10, WINDOW_MS);
    if (!rl.allowed) {
      return json({ ok: false, error: "Too many requests. Please try again later." }, 429);
    }

    const body = await req.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review your new password.", issues: parsed.error.issues },
        422,
      );
    }

    const user = await consumePasswordResetToken(parsed.data.token);
    if (!user) {
      throw new ApiError(400, "This reset link is invalid or has expired. Request a new one.");
    }

    const passwordHash = await hashPassword(parsed.data.password);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await logActivity({
      action: "auth.password_reset_completed",
      userId: user.id,
      meta: { email: user.email },
      ip,
    });

    return json({
      ok: true,
      message: "Password updated. Sign in with your new password.",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
