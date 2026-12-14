import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { seedAdmin, seedRoleUser, tokenFor, adminRequest, publicRequest, BASE } from "./helpers";
import { resetRateLimits } from "@/lib/rate-limit";
import { GET as invoicesGET, POST as invoicesPOST } from "@/app/api/admin/invoices/route";
import { GET as statsGET } from "@/app/api/admin/invoices/stats/route";

const validInvoice = {
  currency: "LSL",
  issueDate: "2026-12-14",
  dueDate: "2026-12-28",
  paymentTerms: "Net 14",
  customer: {
    name: "Test Customer",
    company: "Test Co",
    email: "billing@test.co",
    phone: "+266 5000 0000",
    billingAddress: "Maseru, Lesotho",
  },
  items: [
    {
      description: "Service",
      quantity: "1",
      unitPrice: "1000.00",
      discountType: "NONE",
      discountValue: "0",
      taxRate: "0",
    },
  ],
  charges: [],
  notes: "Thanks",
};

describe("invoice admin API", () => {
  beforeEach(() => resetRateLimits());

  it("blocks unauthenticated requests", async () => {
    const getRes = await invoicesGET(publicRequest(`${BASE}/api/admin/invoices`, { withHeader: true }));
    expect(getRes.status).toBe(401);
    const statsRes = await statsGET(publicRequest(`${BASE}/api/admin/invoices/stats`, { withHeader: true }));
    expect(statsRes.status).toBe(401);
  });

  it("blocks users without the invoices permission", async () => {
    await seedAdmin();
    const comms = await seedRoleUser("COMMS_ADMIN", "comms-invoices@adapt.test");
    const token = await tokenFor(comms.id, "COMMS_ADMIN", "comms-invoices@adapt.test");

    const getRes = await invoicesGET(adminRequest(`${BASE}/api/admin/invoices`, token, { method: "GET" }));
    expect(getRes.status).toBe(403);

    const postRes = await invoicesPOST(
      adminRequest(`${BASE}/api/admin/invoices`, token, { body: validInvoice }),
    );
    expect(postRes.status).toBe(403);
  });

  it("allows a permitted admin to create and list invoices", async () => {
    const { user } = await seedAdmin();
    const token = await tokenFor(user.id, "SUPER_ADMIN");

    const createRes = await invoicesPOST(
      adminRequest(`${BASE}/api/admin/invoices`, token, { body: { ...validInvoice, idempotencyKey: "test-create-1" } }),
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.ok).toBe(true);
    expect(created.data.number).toMatch(/^ADAPT-\d{4}-\d{4}$/);
    expect(created.data.totals.totalCents).toBe(100000);
    expect(created.data.status).toBe("DRAFT");

    const listRes = await invoicesGET(adminRequest(`${BASE}/api/admin/invoices`, token, { method: "GET" }));
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list.ok).toBe(true);
    expect(list.data.rows.some((r: { number: string }) => r.number === created.data.number)).toBe(true);

    // same idempotency key should not create a second invoice
    const dupRes = await invoicesPOST(
      adminRequest(`${BASE}/api/admin/invoices`, token, { body: { ...validInvoice, idempotencyKey: "test-create-1" } }),
    );
    expect(dupRes.status).toBe(201);
    const dup = await dupRes.json();
    expect(dup.data.id).toBe(created.data.id);

    const count = await prisma.invoice.count();
    expect(count).toBe(1);
  });
});
