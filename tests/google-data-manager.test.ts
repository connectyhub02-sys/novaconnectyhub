import { describe, expect, it } from "vitest";
import { dataManagerAvailable, dataManagerScope, dataManagerState } from "@/lib/google/data-manager";

describe("Data Manager permission", () => {
  it("stays off clients until Google verifies it", () => {
    expect(dataManagerAvailable(false, {})).toBe(false);
    expect(dataManagerState([], false, {})).toBe("pending");
    expect(dataManagerState([], false, { GOOGLE_DATA_MANAGER_ENABLED: "true" })).toBe("authorize");
  });
  it("lets ConnectyHub's own company ask for it before that", () => {
    expect(dataManagerState([], true, {})).toBe("authorize");
  });
  it("is ready once the owner grants exactly that permission", () => {
    expect(dataManagerState([dataManagerScope], false, {})).toBe("ready");
    expect(dataManagerState(["https://www.googleapis.com/auth/datamanager.partnerlink"], true, {})).toBe("authorize");
  });
});
