import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { seedAdmin, seedRoleUser, tokenFor, adminRequest, publicRequest, BASE } from "./helpers";
import { resetRateLimits } from "@/lib/rate-limit";
import { GET as proposalsGET, POST as proposalsPOST } from "@/app/api/admin/proposals/route";
import { GET as statsGET } from "@/app/api/admin/proposals/stats/route";
import { GET as detailGET, PUT as detailPUT } from "@/app/api/admin/proposals/[id]/route";
import { POST as statusPOST } from "@/app/api/admin/proposals/[id]/status/route";
import { POST as sendPOST } from "@/app/api/admin/proposals/[id]/send/route";
import { GET as profileGET, PUT as profilePUT } from "@/app/api/admin/proposals/profile/route";

const brief = {
  companyName: "Teboho Projects",
  contactEmail: "info@teboho.example",
  contactName: "Lerato Teboho",
  contactRole: "Managing Director",
  industry: "construction",
  companyContext: "They manage regional infrastructure projects.",
  opportunity: "one place for field reports and approvals",
  tone: "confident",
  relationship: "new",
  selectedServiceIds: ["ai-software", "cybersecurity"],
  bespokeScope: "Pilot with three site managers.",
  desiredOutcome: "Faster approvals with a clear audit trail",
  callToAction: "A short scoping session",
};

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("proposal letters admin API", () => {
  beforeEach(() => resetRateLimits());

  it("blocks unauthenticated and non-founder access", async () => {
    const getRes = await proposalsGET(publicRequest(`${BASE}/api/admin/proposals`, { withHeader: true }));
    expect(getRes.status).toBe(401);

    await seedAdmin();
    const comms = await seedRoleUser("COMMS_ADMIN", "comms-proposals@adapt.test");
    const token = await tokenFor(comms.id, "COMMS_ADMIN", "comms-proposals@adapt.test");

    const statsRes = await statsGET(adminRequest(`${BASE}/api/admin/proposals/stats`, token, { method: "GET" }));
    expect(statsRes.status).toBe(403);

    const createRes = await proposalsPOST(adminRequest(`${BASE}/api/admin/proposals`, token, { body: brief }));
    expect(createRes.status).toBe(403);
  });

  it("creates, composes, approves and reopens a proposal", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");

    const createRes = await proposalsPOST(
      adminRequest(`${BASE}/api/admin/proposals`, token, {
        body: { ...brief, idempotencyKey: "proposal-create-1" },
      }),
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.ok).toBe(true);
    expect(created.data.number).toMatch(/^ADAPT-PROP-\d{4}-\d{4}$/);

    const dupRes = await proposalsPOST(
      adminRequest(`${BASE}/api/admin/proposals`, token, {
        body: { ...brief, idempotencyKey: "proposal-create-1" },
      }),
    );
    expect(dupRes.status).toBe(201);
    expect((await dupRes.json()).data.id).toBe(created.data.id);

    const detailRes = await detailGET(
        adminRequest(`${BASE}/api/admin/proposals/${created.data.id}`, token, { method: "GET" }),
        params(created.data.id),
    );
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.data.companyName).toBe(brief.companyName);
    expect(detail.data.fullText).toContain("AI & Software Development");
    expect(detail.data.fullText).toContain("Cybersecurity");
    expect(detail.data.fullText).toContain("Pilot with three site managers.");
    expect(detail.data.status).toBe("DRAFT");

    const approveRes = await statusPOST(
      adminRequest(`${BASE}/api/admin/proposals/${created.data.id}/status`, token, {
        body: { action: "approve" },
      }),
      params(created.data.id),
    );
    expect(approveRes.status).toBe(200);
    expect((await approveRes.json()).data.status).toBe("APPROVED");

    const lockedRes = await detailPUT(
      adminRequest(`${BASE}/api/admin/proposals/${created.data.id}`, token, {
        method: "PUT",
        body: {
          subject: "Changed",
          greeting: detail.data.greeting,
          opening: detail.data.opening,
          valueBlock: detail.data.valueBlock,
          servicesBlock: detail.data.servicesBlock,
          whyUsBlock: detail.data.whyUsBlock,
          nextStepsBlock: detail.data.nextStepsBlock,
          closing: detail.data.closing,
        },
      }),
      params(created.data.id),
    );
    expect(lockedRes.status).toBe(409);

    const reopenRes = await statusPOST(
      adminRequest(`${BASE}/api/admin/proposals/${created.data.id}/status`, token, {
        body: { action: "reopen" },
      }),
      params(created.data.id),
    );
    expect(reopenRes.status).toBe(200);
    const reopened = await reopenRes.json();
    expect(reopened.data.status).toBe("DRAFT");
    expect(reopened.data.approvedAt).toBeNull();

    const listRes = await proposalsGET(
      adminRequest(`${BASE}/api/admin/proposals?q=Teboho&status=DRAFT`, token, { method: "GET" }),
    );
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list.data.total).toBe(1);
    expect(list.data.rows[0].number).toBe(created.data.number);

    const stats = await statsGET(
      adminRequest(`${BASE}/api/admin/proposals/stats`, token, { method: "GET" }),
    );
    expect((await stats.json()).data.DRAFT).toBe(1);
    expect(await prisma.proposalLetter.count()).toBe(1);
  });

  it("validates briefs and protects email delivery", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");

    const invalidRes = await proposalsPOST(
      adminRequest(`${BASE}/api/admin/proposals`, token, {
        body: { ...brief, selectedServiceIds: ["not-a-service"] },
      }),
    );
    expect(invalidRes.status).toBe(422);

    const createRes = await proposalsPOST(adminRequest(`${BASE}/api/admin/proposals`, token, { body: brief }));
    const created = await createRes.json();

    const earlySend = await sendPOST(
      adminRequest(`${BASE}/api/admin/proposals/${created.data.id}/send`, token, {
        body: { to: brief.contactEmail, subject: "Test" },
      }),
      params(created.data.id),
    );
    expect(earlySend.status).toBe(409);
  });

  it("loads and updates the proposal profile", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");

    const initial = await profileGET(
      adminRequest(`${BASE}/api/admin/proposals/profile`, token, { method: "GET" }),
    );
    expect(initial.status).toBe(200);
    const current = (await initial.json()).data;
    expect(current.companyName).toBe("ADAPT Technologies");

    const updatedRes = await profilePUT(
      adminRequest(`${BASE}/api/admin/proposals/profile`, token, {
        method: "PUT",
        body: { ...current, differentiators: ["Local delivery", "Practical engineering"] },
      }),
    );
    expect(updatedRes.status).toBe(200);
    const updated = (await updatedRes.json()).data;
    expect(updated.differentiators).toEqual(["Local delivery", "Practical engineering"]);
  });
});
