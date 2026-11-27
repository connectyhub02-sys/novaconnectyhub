import { describe, expect, it } from "vitest";
import { isolateOrganizationTrafficCredentials, organizationTrafficCredentials } from "@/lib/traffic/credential-scope";
describe("Organization traffic credentials", () => {
  it("retains shared OAuth application configuration without inheriting any platform account", () => {
    const shared = new Map<string, string>(organizationTrafficCredentials.map(key => [key, "platform-private"]));
    shared.set("YOUTUBE_CLIENT_ID", "app"); shared.set("YOUTUBE_CLIENT_SECRET", "app-secret");
    const result = isolateOrganizationTrafficCredentials(shared, new Map());
    expect([...result]).toEqual([["YOUTUBE_CLIENT_ID", "app"], ["YOUTUBE_CLIENT_SECRET", "app-secret"]]);
    expect(shared.get("GOOGLE_ADS_REFRESH_TOKEN")).toBe("platform-private");
  });
  it("uses only the company's explicit grants and account choices", () => {
    const result = isolateOrganizationTrafficCredentials(new Map([["GOOGLE_ADS_REFRESH_TOKEN", "platform"], ["META_ACCESS_TOKEN", "platform"]]), new Map([["GOOGLE_ADS_REFRESH_TOKEN", "own"], ["GOOGLE_ADS_CUSTOMER_ID", "123"]]));
    expect(result.get("GOOGLE_ADS_REFRESH_TOKEN")).toBe("own"); expect(result.get("GOOGLE_ADS_CUSTOMER_ID")).toBe("123"); expect(result.has("META_ACCESS_TOKEN")).toBe(false);
  });
});
