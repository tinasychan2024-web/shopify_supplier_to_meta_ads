import { describe, expect, it } from "vitest";

import { MockSupplierConnector } from "../src/connector.js";

const connector = new MockSupplierConnector();

describe("MockSupplierConnector", () => {
  it("returns hits matching by title substring (case insensitive)", async () => {
    const results = await connector.searchProducts({ text: "LAMP", page: 1, pageSize: 20 });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.title.toLowerCase().includes("lamp"))).toBe(true);
  });

  it("matches by tag", async () => {
    const results = await connector.searchProducts({ text: "hydration", page: 1, pageSize: 20 });
    expect(results.some((r) => r.title.toLowerCase().includes("hydration"))).toBe(true);
  });

  it("filters by shipsTo country", async () => {
    const us = await connector.searchProducts({ text: "carafe", page: 1, pageSize: 20, shipsTo: "GB" });
    expect(us.length).toBeGreaterThan(0);
    const none = await connector.searchProducts({ text: "carafe", page: 1, pageSize: 20, shipsTo: "DE" });
    expect(none.length).toBe(0);
  });

  it("normalizes products with money in minor units (bigint)", async () => {
    const [first] = await connector.searchProducts({ text: "lamp", page: 1, pageSize: 1 });
    expect(typeof first?.baseCost.amount).toBe("bigint");
    expect(first?.baseCost.currency).toBe("USD");
  });

  it("returns inventory snapshots per variant", async () => {
    const snapshots = await connector.syncInventory(["MK-1001"]);
    expect(snapshots).toHaveLength(2);
    expect(snapshots.every((s) => s.supplierProductId === "MK-1001")).toBe(true);
  });

  it("throws on unknown product", async () => {
    await expect(connector.getProduct("does-not-exist")).rejects.toThrow();
  });
});
