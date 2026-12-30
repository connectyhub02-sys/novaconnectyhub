/** The company's own fixed video room, written as the place of a service. Safe for the browser. */
const hosts = /(^|\.)(meet\.google\.com|zoom\.us|zoom\.com|teams\.microsoft\.com|teams\.live\.com|whereby\.com|webex\.com|jit\.si|call\.whatsapp\.com)$/i;
export function isMeetingLink(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && hosts.test(url.hostname) && url.pathname.length > 1;
  } catch { return false; }
}
