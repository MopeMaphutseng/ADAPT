import { describe, it, expect, vi, beforeEach } from "vitest";
import { resetRateLimits } from "@/lib/rate-limit";
import { seedAdmin, tokenFor, adminRequest, BASE } from "./helpers";
import { POST as proposalsPOST } from "@/app/api/admin/proposals/route";
import { POST as statusPOST } from "@/app/api/admin/proposals/[id]/status/route";
import { GET as pdfGET } from "@/app/api/admin/proposals/[id]/pdf/route";
import { POST as sendPOST } from "@/app/api/admin/proposals/[id]/send/route";

vi.mock("@/lib/mail", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/mail")>();
  return {
    ...actual,
    sendNotificationMail: vi.fn(),
    getLastMailError: vi.fn(),
  };
});

import { getLastMailError, sendNotificationMail } from "@/lib/mail";

const mockedSend = vi.mocked(sendNotificationMail);
const mockedError = vi.mocked(getLastMailError);

const brief = {
  companyName: "Pacitos Limited",
  contactEmail: "info@pacitos.example",
  contactName: "Paco Mokoena",
  contactRole: "Director",
  industry: "retail",
  companyContext: "They operate community retail outlets.",
  opportunity: "a practical stock and sales view across outlets",
  selectedServiceIds: ["ai-software"],
  bespokeScope: "Pilot at two outlets.",
  desiredOutcome: "Daily visibility of stock movement",
  callToAction: "A short discovery call",
  sourceLetter: "Subject: Stock visibility for Pacitos\n\nDear Paco,\n\nWe can give your team one reliable view of stock across outlets.\n\nKind regards,\nPula",
  theme: "forest" as const,
};

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function createApproved(token: string, key: string) {
  const createRes = await proposalsPOST(
    adminRequest(`${BASE}/api/admin/proposals`, token, {
      body: { ...brief, idempotencyKey: key },
    }),
  );
  expect(createRes.status).toBe(201);
  const created = await createRes.json();
  const approveRes = await statusPOST(
    adminRequest(`${BASE}/api/admin/proposals/${created.data.id}/status`, token, {
      body: { action: "approve" },
    }),
    params(created.data.id),
  );
  expect(approveRes.status).toBe(200);
  return created.data.id as string;
}

describe("proposal PDF and email delivery", () => {
  beforeEach(() => {
    resetRateLimits();
    vi.clearAllMocks();
    process.env.SMTP_HOST = "smtp.test";
    mockedSend.mockResolvedValue(true);
    mockedError.mockReturnValue(null);
  });

  it("renders the PDF, attaches it, and marks the proposal sent", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");
    const id = await createApproved(token, "delivery-1");

    const pdfRes = await pdfGET(
      adminRequest(`${BASE}/api/admin/proposals/${id}/pdf`, token, { method: "GET" }),
      params(id),
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toContain("application/pdf");
    const bytes = Buffer.from(await pdfRes.arrayBuffer());
    expect(bytes.subarray(0, 4).toString()).toBe("%PDF");

    const sendRes = await sendPOST(
      adminRequest(`${BASE}/api/admin/proposals/${id}/send`, token, {
        body: { to: brief.contactEmail, subject: "Proposal for Pacitos" },
      }),
      params(id),
    );
    expect(sendRes.status).toBe(200);
    expect((await sendRes.json()).data.status).toBe("SENT");
    expect(mockedSend).toHaveBeenCalledTimes(1);
    const options = mockedSend.mock.calls[0][0];
    expect(options.to).toBe(brief.contactEmail);
    expect(options.attachments?.[0].contentType).toBe("application/pdf");
    expect(options.attachments?.[0].filename).toMatch(/^Proposal-ADAPT-PROP-\d{4}-\d{4}\.pdf$/);
  });

  it("returns the SMTP failure reason without marking the proposal sent", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");
    const id = await createApproved(token, "delivery-2");

    mockedSend.mockResolvedValue(false);
    mockedError.mockReturnValue("Invalid sender address");

    const sendRes = await sendPOST(
      adminRequest(`${BASE}/api/admin/proposals/${id}/send`, token, {
        body: { to: brief.contactEmail, subject: "Proposal for Pacitos" },
      }),
      params(id),
    );
    expect(sendRes.status).toBe(502);
    expect((await sendRes.json()).error).toContain("Invalid sender address");
  });
});
