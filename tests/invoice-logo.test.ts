import { describe, expect, it } from "vitest";
import { resolveInvoiceLogo } from "@/lib/invoices/logo";

describe("invoice logo resolver", () => {
  it("inlines the bundled default logo as a data URI", async () => {
    const resolved = await resolveInvoiceLogo("/invoice-logo.png");
    expect(resolved).toMatch(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/);
  });

  it("passes remote logo URLs through unchanged", async () => {
    await expect(
      resolveInvoiceLogo("https://cdn.example.com/brand/logo.png"),
    ).resolves.toBe("https://cdn.example.com/brand/logo.png");
  });

  it("falls back to an absolute URL when a local asset is missing", async () => {
    const resolved = await resolveInvoiceLogo("/uploads/does-not-exist.png");
    expect(resolved).toMatch(/^https?:\/\/.+\/uploads\/does-not-exist\.png$/);
  });

  it("drops empty, unsafe and path-traversal values", async () => {
    await expect(resolveInvoiceLogo(null)).resolves.toBeNull();
    await expect(resolveInvoiceLogo("")).resolves.toBeNull();
    await expect(resolveInvoiceLogo("javascript:alert(1)")).resolves.toBeNull();
    await expect(resolveInvoiceLogo("//evil.example.com/x.png")).resolves.toBeNull();
    await expect(resolveInvoiceLogo("/../package.json")).resolves.toBeNull();
  });
});
