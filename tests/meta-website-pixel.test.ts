import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { websitePixelProblem } from "../src/lib/meta/pixel-conversions";

describe("websitePixelProblem", () => {
  const ready = { pixel_id: "1", ad_account_id: "act_1", enabled: true, test_event_code: null };
  it("accepts an active production Pixel of the same account", () => expect(websitePixelProblem(ready, "act_1")).toBeNull());
  it("blocks website campaigns without a measurable Pixel", () => {
    expect(websitePixelProblem(null, "act_1")).toMatch(/escolha o Pixel/);
    expect(websitePixelProblem({ ...ready, ad_account_id: "act_2" }, "act_1")).toMatch(/outra conta/);
    expect(websitePixelProblem({ ...ready, enabled: false }, "act_1")).toMatch(/pausada/);
    expect(websitePixelProblem({ ...ready, test_event_code: "TEST1" }, "act_1")).toMatch(/modo de teste/);
  });
});
