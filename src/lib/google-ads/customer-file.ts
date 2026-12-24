import { sha256 } from "@/lib/meta/audience-file";

/** Google counts "ana.lima+promo@gmail.com" and "analima@gmail.com" as the same person. */
export function googleEmail(e: string) { const [user, host] = e.split("@"); return host === "gmail.com" || host === "googlemail.com" ? `${user.split("+")[0].replace(/\./g, "")}@${host}` : e; }
/** Google's format: phone with "+" and country code. Runs in the browser, only the codes leave the computer. */
export async function hashForGoogle(rows: [string, string][]) {
  const out: [string, string][] = []; for (const [phone, email] of rows) out.push([phone ? await sha256(`+${phone}`) : "", email ? await sha256(googleEmail(email)) : ""]); return out;
}
