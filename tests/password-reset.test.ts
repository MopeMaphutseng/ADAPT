import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { seedAdmin, publicRequest, BASE } from "./helpers";
import { resetRateLimits } from "@/lib/rate-limit";
import { verifyPassword } from "@/lib/password";
import { issuePasswordResetToken } from "@/lib/password-reset";
import { POST as forgotPOST } from "@/app/api/auth/forgot-password/route";
import { POST as resetPOST } from "@/app/api/auth/reset-password/route";
import { POST as loginPOST } from "@/app/api/auth/login/route";

const NEW_PASSWORD = "Str0ng!ResetPassword";

describe("password reset", () => {
  beforeEach(() => resetRateLimits());

  it("returns the same response for known and unknown emails", async () => {
    const { user } = await seedAdmin();

    const unknown = await forgotPOST(
      publicRequest(`${BASE}/api/auth/forgot-password`, {
        withHeader: true,
        withOrigin: true,
        body: { email: "nobody@adapt.test" },
      }),
    );
    const known = await forgotPOST(
      publicRequest(`${BASE}/api/auth/forgot-password`, {
        withHeader: true,
        withOrigin: true,
        body: { email: user.email },
      }),
    );

    expect(unknown.status).toBe(200);
    expect(known.status).toBe(200);
    expect((await unknown.json()).message).toBe((await known.json()).message);
    expect(await prisma.passwordResetToken.count({ where: { userId: user.id } })).toBe(1);
  });

  it("changes the password and rejects the previous one", async () => {
    const { user } = await seedAdmin();
    const token = await issuePasswordResetToken(user.id);

    const reset = await resetPOST(
      publicRequest(`${BASE}/api/auth/reset-password`, {
        withHeader: true,
        withOrigin: true,
        body: { token, password: NEW_PASSWORD },
      }),
    );
    expect(reset.status).toBe(200);

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await verifyPassword(NEW_PASSWORD, updated.passwordHash)).toBe(true);

    const oldLogin = await loginPOST(
      publicRequest(`${BASE}/api/auth/login`, {
        withHeader: true,
        withOrigin: true,
        body: { email: user.email, password: "test-admin-password-123" },
      }),
    );
    expect(oldLogin.status).toBe(401);

    const newLogin = await loginPOST(
      publicRequest(`${BASE}/api/auth/login`, {
        withHeader: true,
        withOrigin: true,
        body: { email: user.email, password: NEW_PASSWORD },
      }),
    );
    expect(newLogin.status).toBe(200);
  });

  it("rejects weak passwords, expired tokens and reuse", async () => {
    const { user } = await seedAdmin();
    const weakToken = await issuePasswordResetToken(user.id);

    const weak = await resetPOST(
      publicRequest(`${BASE}/api/auth/reset-password`, {
        withHeader: true,
        withOrigin: true,
        body: { token: weakToken, password: "weakpass" },
      }),
    );
    expect(weak.status).toBe(422);

    const expiredToken = await issuePasswordResetToken(user.id);
    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expired = await resetPOST(
      publicRequest(`${BASE}/api/auth/reset-password`, {
        withHeader: true,
        withOrigin: true,
        body: { token: expiredToken, password: NEW_PASSWORD },
      }),
    );
    expect(expired.status).toBe(400);

    const token = await issuePasswordResetToken(user.id);
    const first = await resetPOST(
      publicRequest(`${BASE}/api/auth/reset-password`, {
        withHeader: true,
        withOrigin: true,
        body: { token, password: NEW_PASSWORD },
      }),
    );
    expect(first.status).toBe(200);

    const second = await resetPOST(
      publicRequest(`${BASE}/api/auth/reset-password`, {
        withHeader: true,
        withOrigin: true,
        body: { token, password: NEW_PASSWORD },
      }),
    );
    expect(second.status).toBe(400);
  });
});
