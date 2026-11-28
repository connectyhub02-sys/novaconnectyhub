import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { recentSignupReceipt, signupMeasurement, signupMeasurementFrame } from "@/lib/google/signup-measurement";
const now = Date.parse("2026-11-28T18:00:00Z"), recent = "2026-11-28T17:59:00Z", id = "2011480762";
const prepared = { customerId: id, resourceName: `customers/${id}/conversionActions/123`, adsConversionId: "AW-123456789", label: "AbC_1234", event: "sign_up", category: "SIGNUP", status: "ENABLED", primary: false };
const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn() }, client = { from: vi.fn(() => query) };
beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("TRACKING_PUBLIC_TOKEN_SECRET", "private-signing-secret"); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
describe("optional own signup measurement", () => {
  it("only accepts recently completed real signups, never admins, incomplete, old or future records", () => {
    const receipt = recentSignupReceipt("user-1", recent, false, "private", now);
    expect(receipt).toMatch(/^[a-f0-9]{64}$/); expect(receipt).not.toContain("user-1");
    expect(receipt).toBe(recentSignupReceipt("user-1", recent, false, "private", now));
    expect(receipt).not.toBe(recentSignupReceipt("user-2", recent, false, "private", now));
    for (const date of [null, "bad-date", "2026-11-27T18:00:00Z", "2026-11-28T18:01:00Z"]) expect(recentSignupReceipt("user-1", date, false, "private", now)).toBeNull();
    expect(recentSignupReceipt("admin", recent, true, "private", now)).toBeNull();
    expect(recentSignupReceipt("user", recent, false, undefined, now)).toBeNull();
  });
  it.each([false, undefined])("never serves a tag while the platform option is off (%s)", async enabled => {
    query.maybeSingle.mockResolvedValueOnce({ data: { signup_completed_at: recent, is_platform_admin: false } })
      .mockResolvedValueOnce({ data: { id: "internal-org" } })
      .mockResolvedValueOnce({ data: { status: "connected", metadata: { selected_customer_id: id, prepared_ads_conversion: prepared, platform_signup_measurement: enabled } } });
    expect(await signupMeasurement(client as never, "authenticated-user")).toBeNull();
    expect(query.eq).toHaveBeenCalledWith("id", "authenticated-user");
    expect(query.eq).toHaveBeenCalledWith("slug", "connectyhub-platform-whatsapp"); expect(query.eq).toHaveBeenCalledWith("plan_code", "internal");
    expect(query.eq).toHaveBeenCalledWith("organization_id", "internal-org");
  });
  it("returns only a deduplication receipt and the own operation's identifiers after opt-in", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { signup_completed_at: recent, is_platform_admin: false } })
      .mockResolvedValueOnce({ data: { id: "internal-org" } })
      .mockResolvedValueOnce({ data: { status: "connected", metadata: { selected_customer_id: id, prepared_ads_conversion: prepared, platform_signup_measurement: true } } });
    const result = await signupMeasurement(client as never, "authenticated-user");
    expect(result).toEqual({ eventId: expect.stringMatching(/^[a-f0-9]{64}$/), adsConversionId: "AW-123456789", sendTo: "AW-123456789/AbC_1234" });
    expect(JSON.stringify(result)).not.toMatch(/authenticated-user|internal-org|private/);
  });
  it("does not reuse an old account's action after changing the advertiser", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { signup_completed_at: recent, is_platform_admin: false } })
      .mockResolvedValueOnce({ data: { id: "internal-org" } })
      .mockResolvedValueOnce({ data: { status: "connected", metadata: { selected_customer_id: "9999999999", prepared_ads_conversion: prepared, platform_signup_measurement: true } } });
    expect(await signupMeasurement(client as never, "user")).toBeNull();
  });
  it("does not load Google before a same-origin parent's explicit consent; sends one event with a fixed public URL", async () => {
    const { runInNewContext } = await import("node:vm");
    const html = signupMeasurementFrame({ eventId: "receipt", adsConversionId: "AW-123456789", sendTo: "AW-123456789/AbC_1234" }, "nonce123");
    const script = /<script nonce="nonce123">([\s\S]*?)<\/script>/.exec(html)![1];
    let handler: (event: unknown) => void = () => {};
    const appendChild = vi.fn(), parent = {}, context = { addEventListener: (_name: string, fn: typeof handler) => { handler = fn; }, location: { origin: "https://www.connectyhub.com.br" }, parent, document: { createElement: () => ({}), head: { appendChild } }, window: {} };
    context.window = context;
    runInNewContext(script, context);
    expect(appendChild).not.toHaveBeenCalled();
    handler({ source: parent, origin: "https://attacker.test", data: { type: "connectyhub:signup-consent", granted: true } });
    handler({ source: parent, origin: context.location.origin, data: { type: "connectyhub:signup-consent", granted: false } });
    expect(appendChild).not.toHaveBeenCalled();
    const event = { source: parent, origin: context.location.origin, data: { type: "connectyhub:signup-consent", granted: true } };
    handler(event); handler(event);
    expect(appendChild).toHaveBeenCalledTimes(1);
    const queue = (context as unknown as { dataLayer: IArguments[] }).dataLayer.map(args => Array.from(args));
    expect(queue.find(args => args[0] === "event")).toEqual(["event", "conversion", { send_to: "AW-123456789/AbC_1234", transaction_id: "receipt", page_location: "https://www.connectyhub.com.br/cadastro", page_referrer: "" }]);
  });
});
