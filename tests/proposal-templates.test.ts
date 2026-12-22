import { describe, it, expect, beforeEach } from "vitest";
import { resetRateLimits } from "@/lib/rate-limit";
import { seedAdmin, tokenFor, adminRequest, BASE } from "./helpers";
import { PROPOSAL_TEMPLATES, getProposalTemplate, renderProposalTemplate } from "@/lib/proposals/templates";
import { POST as proposalsPOST } from "@/app/api/admin/proposals/route";
import { GET as detailGET } from "@/app/api/admin/proposals/[id]/route";

const brief = {
  companyName: "Pacitos Limited",
  contactEmail: "info@pacitos.example",
  contactName: "Paco Mokoena",
  industry: "retail",
  companyContext: "They operate community retail outlets.",
  opportunity: "one reliable view of stock across outlets",
  selectedServiceIds: ["ai-software", "embedded-iot"],
  bespokeScope: "Pilot at two outlets.",
  desiredOutcome: "Daily visibility of stock movement",
  callToAction: "A 20-minute discovery call",
};

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("proposal letter templates", () => {
  beforeEach(() => resetRateLimits());

  it("renders every template with personalised values and no leftover placeholders", () => {
    for (const template of PROPOSAL_TEMPLATES) {
      const rendered = renderProposalTemplate(template.id, brief);
      if (template.id === "blank") {
        expect(rendered).toBe("");
        continue;
      }
      expect(rendered).toContain("Pacitos Limited");
      expect(rendered).toContain("Paco Mokoena");
      if (template.body.includes("{{servicesList}}")) {
        expect(rendered).toContain("AI & Software Development");
      }
      expect(rendered).toContain("Daily visibility of stock movement");
      expect(rendered).not.toMatch(/\{\{\w+\}\}/);
    }
  });

  it("keeps short outreach short and full proposals structured", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");

    const outreachRes = await proposalsPOST(
      adminRequest(`${BASE}/api/admin/proposals`, token, {
        body: { ...brief, templateId: "discovery-outreach", idempotencyKey: "template-outreach-1" },
      }),
    );
    expect(outreachRes.status).toBe(201);
    const outreachId = (await outreachRes.json()).data.id as string;
    const outreach = await (
      await detailGET(adminRequest(`${BASE}/api/admin/proposals/${outreachId}/status`, token, { method: "GET" }), params(outreachId))
    ).json();
    expect(outreach.data.theme).toBe("midnight");
    expect(outreach.data.fullText).toContain("PROPOSED NEXT STEPS");
    expect(outreach.data.fullText).not.toContain("WHAT WE CAN DELIVER");

    const fullRes = await proposalsPOST(
      adminRequest(`${BASE}/api/admin/proposals`, token, {
        body: { ...brief, templateId: "full-proposal", idempotencyKey: "template-full-1" },
      }),
    );
    expect(fullRes.status).toBe(201);
    const fullId = (await fullRes.json()).data.id as string;
    const full = await (
      await detailGET(adminRequest(`${BASE}/api/admin/proposals/${fullId}/status`, token, { method: "GET" }), params(fullId))
    ).json();
    expect(full.data.fullText).toContain("WHAT WE CAN DELIVER");
    expect(full.data.fullText).toContain("WHY ADAPT TECHNOLOGIES");
    expect(full.data.fullText).toContain("Pilot at two outlets.");
  });

  it("rejects unknown template IDs", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");
    const res = await proposalsPOST(
      adminRequest(`${BASE}/api/admin/proposals`, token, {
        body: { ...brief, templateId: "does-not-exist" },
      }),
    );
    expect(res.status).toBe(422);
    expect(getProposalTemplate("blank")?.body).toBe("");
  });
});
