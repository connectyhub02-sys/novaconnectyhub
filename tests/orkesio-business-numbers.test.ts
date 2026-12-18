import { expect, it, vi } from "vitest";
import { listOrganizationNumbers } from "@/lib/orkesio/business";
vi.mock("server-only", () => ({}));

function database(fail = false) {
  const builder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue(fail
      ? { data: null, error: { message: "invalid status" } }
      : { data: [{ id: "one", status: "connected" }], error: null }),
  };
  return { builder, client: { from: () => builder } as unknown as Parameters<typeof listOrganizationNumbers>[0] };
}

it("filters by company, credential and the valid archived state", async () => {
  const { client, builder } = database();
  const numbers = await listOrganizationNumbers(client, "own");
  expect(builder.eq).toHaveBeenCalledWith("organization_id", "own");
  expect(builder.not).toHaveBeenCalledWith("instance_token_encrypted", "is", null);
  expect(builder.neq.mock.calls).toEqual([["status", "archived"]]);
  expect(numbers).toMatchObject([{ id: "one", connected: true }]);
});

it("does not report a failed lookup as an empty WhatsApp account", async () => {
  await expect(listOrganizationNumbers(database(true).client, "own")).rejects.toThrow("carregar os números");
});
