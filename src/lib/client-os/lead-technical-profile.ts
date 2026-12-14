type RecordValue = Record<string, unknown>;
export type LeadTechnicalTracking = {
  device: string | null;
  browser: string | null;
  os: string | null;
  location: string | null;
  /** Exact location the person shared (browser GPS): "lat,lng" with accuracy and date. */
  preciseLocation?: { latitude: number; longitude: number; accuracy: number | null; capturedAt: string | null } | null;
  ipAddress: string | null;
  lastClick: string | null;
  pushPermission?: string | null;
  landingPage?: string | null;
  referrer?: string | null;
  campaign?: string | null;
  medium?: string | null;
};

/** Latest available observation per field; unrelated events cannot erase it. */
export function resolveLeadTechnicalTracking(metadata: RecordValue, events: Array<{ event_type: string; occurred_at: string | null; payload: unknown }>): LeadTechnicalTracking {
  const ordered = [...events].sort((a, b) => Date.parse(b.occurred_at ?? "") - Date.parse(a.occurred_at ?? ""));
  const payloads = ordered.map(event => record(event.payload));
  const sources = [...payloads.flatMap(value => [value, record(value.metadata)]), metadata];
  const pick = (...keys: string[]) => {
    for (const source of sources) for (const key of keys) {
      const value = text(source[key]) ?? text(record(source.tracking)[key]);
      if (value) return value;
    }
    return null;
  };
  // Keep city/region/country from the same visit instead of mixing locations.
  const location = sources.map(source => [text(source.city), text(source.region), text(source.country)].filter(Boolean).join(" / ")).find(Boolean) ?? null;
  const precise = [metadata, ...sources].map(source => readPreciseLocation(source.precise_location)).find(Boolean) ?? null;
  const click = ordered.find(event => ["tracked_link.clicked", "button_clicked", "link_clicked", "click"].includes(event.event_type));
  const pushEvent = ordered.find(event => event.event_type === "push_permission_status" && (text(record(event.payload).permission) || text(record(record(event.payload).metadata).permission)));
  return { device: pick("device_type", "device"), browser: pick("browser"), os: pick("os"), location, preciseLocation: precise, ipAddress: pick("ip_address", "ip"), lastClick: click?.occurred_at ?? text(metadata.last_click_at),
    pushPermission: pushEvent ? text(record(pushEvent.payload).permission) ?? text(record(record(pushEvent.payload).metadata).permission) : pick("push_permission"),
    landingPage: pick("landing_page", "entry_url", "page_url", "page_path"), referrer: pick("referrer", "referrer_url"), campaign: pick("utm_campaign"), medium: pick("utm_medium"),
  };
}

export function mergeLeadTechnicalTracking(primary: Partial<LeadTechnicalTracking> | undefined, fallback: Partial<LeadTechnicalTracking> | undefined): Partial<LeadTechnicalTracking> {
  return Object.fromEntries(Object.entries({ ...fallback, ...primary }).map(([key, value]) => [key, value ?? fallback?.[key as keyof LeadTechnicalTracking] ?? null]));
}

function record(value: unknown): RecordValue { return value && typeof value === "object" ? value as RecordValue : {}; }
function text(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  return /^(unknown|undefined|null|nao identificado|não identificado)$/i.test(value.trim()) ? null : value.trim();
}

function readPreciseLocation(value: unknown) {
  const item = record(value);
  const latitude = Number(item.latitude), longitude = Number(item.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (latitude === 0 && longitude === 0)) return null;
  const accuracy = Number(item.accuracy ?? item.accuracy_m);
  return { latitude, longitude, accuracy: Number.isFinite(accuracy) ? accuracy : null, capturedAt: text(item.captured_at) };
}
