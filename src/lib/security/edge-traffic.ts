import "server-only";

import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";

import { isPrivateIp, lookupIpLocation, lookupIpNetwork } from "@/lib/tracking/ip-geo";

/**
 * Traffic guard. Caddy (the proxy in front of everything on the VPS) writes one JSON line per
 * request to a log file mounted read-only in the app. Every minute this collector reads what is
 * new, classifies each IP (person, known crawler, cloud server, automation tool, attack), stores
 * per-minute counts and opens firewall blocks for attackers. The host applies the blocks.
 */

export type EdgeKind = "pessoa" | "robo_conhecido" | "servidor" | "automacao" | "ataque";

export type EdgeLogEntry = { at: number; ip: string; method: string; host: string; path: string; status: number; userAgent: string };

const defaultLogPath = "/app/data/edge/access.json";
const maxReadBytes = 24 * 1024 * 1024;

// Paths that only exist on other software (WordPress, PHP, Exchange, routers, Java consoles...) or
// that look for secrets. Nobody browsing a ConnectyHub site asks for them: asking is scanning.
const attackPath = /(^|\/)\.(env|git|svn|hg|ds_store|aws|ssh|htpasswd|htaccess|vscode|idea)(\/|$|\.)|wp-(admin|login|content|includes|config)|wordpress|xmlrpc\.php|phpmyadmin|\/pma\/|\.php\d?(\/|$)|\.aspx?(\/|$)|\.jsp(\/|$)|\.cgi(\/|$)|cgi-bin|boaform|\/owa(\/|$)|autodiscover|rdweb|citrix|activesync|wsuscontent|screenconnect|\/actuator|server-status|phpunit|etc\/passwd|\.\.\/|%2e%2e|\/solr\/|hnap1|\(x\(a\)\)|\/remote\/login|\/manager\/html|geoserver|\/hudson|\/jenkins|\/druid\/|\/telescope|\/_profiler|\/vendor\/|\/config\.json$|\/backup\.(zip|sql|tar)|\.sql(\.gz)?$|\/dump\.|\/shell|\/eval-stdin/i;

// Tools, not browsers. A bare "Mozilla/5.0" or an empty agent is a script pretending.
const automationAgent = /^$|^mozilla\/5\.0$|curl|wget|python|go-http|okhttp|java\/|libwww|httpclient|axios|node-fetch|undici|scrapy|zgrab|masscan|nmap|nikto|sqlmap|nuclei|nemesiis|cpanel-http|httpx|fasthttp|scanner|research|censys|shodan|expanse|l9explore|leakix|odin/i;

// Good crawlers only count as such when they come from their owner's network (anyone can copy the name).
const knownCrawlers: Array<{ agent: RegExp; network: RegExp | null }> = [
  { agent: /googlebot|google-inspectiontool|adsbot-google|mediapartners-google|google-read-aloud|googleother|storebot-google/i, network: /google/i },
  { agent: /bingbot|bingpreview|msnbot|adidxbot/i, network: /microsoft/i },
  { agent: /facebookexternalhit|facebookcatalog|meta-externalagent|meta-externalfetcher|facebot/i, network: /facebook|meta platforms/i },
  { agent: /applebot/i, network: /apple/i },
  { agent: /twitterbot/i, network: /twitter|x corp/i },
  { agent: /linkedinbot/i, network: /linkedin|microsoft/i },
  { agent: /duckduckbot|duckassistbot/i, network: /duckduckgo|microsoft/i },
  // Link previews built on the sender's own phone: residential networks, nothing to verify.
  { agent: /^whatsapp\/|telegrambot|discordbot|slackbot|skypeuripreview/i, network: null },
];

const loginPath = /^\/auth\/v1\/(token|signup|otp|recover|magiclink)|^\/api\/(auth|login|account\/(login|phone-verification))/i;
// Partners and customers' servers send bursts on purpose: webhooks, the public API, Inngest and the AI relay.
const exemptFromFlood = /^\/api\/(inngest|webhooks?|v1|v1beta|internal|whatsapp|public)(\/|$)/i;
const exemptHosts = /^(ai-relay|inngest|ops-inngest)\./i;
const staticAsset = /^\/(_next\/(static|image)|favicon|.*\.(svg|png|jpe?g|gif|webp|ico|css|js|woff2?|mp4|webm)$)/i;

export const edgeLimits = { floodPerMinute: 900, loginPostsPerMinute: 30 };

// The server talking to itself (app -> database gateway, Inngest -> app, Docker networks) is not traffic.
const serverIps = new Set((process.env.EDGE_SERVER_IPS ?? "13.140.34.227").split(",").map(ip => ip.trim()).filter(Boolean));
export function isInternalTraffic(ip: string) {
  return isPrivateIp(ip) || serverIps.has(ip);
}

export function isAttackPath(path: string) {
  return attackPath.test(path);
}

export function parseEdgeLogLine(line: string): EdgeLogEntry | null {
  try {
    const data = JSON.parse(line) as { ts?: number; status?: number; request?: { client_ip?: string; remote_ip?: string; method?: string; host?: string; uri?: string; headers?: Record<string, string[]> }; ua?: string };
    const request = data.request ?? {};
    const ip = (request.client_ip || request.remote_ip || "").trim();
    if (!ip || typeof data.ts !== "number") return null;
    const headers = request.headers ?? {};
    const agentHeader = headers["User-Agent"] ?? headers["user-agent"];
    return {
      at: Math.round(data.ts * 1000),
      ip,
      method: (request.method ?? "GET").toUpperCase(),
      host: (request.host ?? "").replace(/:\d+$/, "").toLowerCase(),
      path: (request.uri ?? "/").split("?")[0].slice(0, 300),
      status: Number(data.status) || 0,
      userAgent: (data.ua ?? (Array.isArray(agentHeader) ? agentHeader[0] : "") ?? "").slice(0, 300),
    };
  } catch {
    return null;
  }
}

/** What one request says about who is behind the IP. */
export function classifyEdgeRequest(entry: Pick<EdgeLogEntry, "path" | "userAgent">, networkOrg: string | null, datacenter: boolean): EdgeKind {
  if (isAttackPath(entry.path)) return "ataque";
  const crawler = knownCrawlers.find(item => item.agent.test(entry.userAgent));
  if (crawler) return !crawler.network || (networkOrg && crawler.network.test(networkOrg)) ? "robo_conhecido" : "automacao";
  if (automationAgent.test(entry.userAgent.trim())) return "automacao";
  if (/headless|phantomjs|selenium|puppeteer|playwright|bot\/|bot-|\bbot\b|crawl|spider|slurp/i.test(entry.userAgent)) return "automacao";
  if (datacenter) return "servidor";
  return "pessoa";
}

const severity: Record<EdgeKind, number> = { pessoa: 0, robo_conhecido: 1, servidor: 2, automacao: 3, ataque: 4 };

export type EdgeMinute = {
  bucket: string; ip: string; kind: EdgeKind; requests: number; attack_hits: number; errors: number; login_posts: number;
  flood_requests: number; hosts: string[]; sample_paths: string[]; attack_paths: string[]; last_at: string;
  country: string | null; city: string | null; network_org: string | null; user_agent: string | null;
};

export function aggregateEdgeEntries(entries: EdgeLogEntry[], lookup: (ip: string) => { country: string | null; city: string | null; network_org: string | null; datacenter: boolean }) {
  const minutes = new Map<string, EdgeMinute>();
  for (const entry of entries) {
    const bucket = new Date(Math.floor(entry.at / 60_000) * 60_000).toISOString();
    const key = `${bucket}|${entry.ip}`;
    const place = lookup(entry.ip);
    const kind = classifyEdgeRequest(entry, place.network_org, place.datacenter);
    let minute = minutes.get(key);
    if (!minute) {
      minute = { bucket, ip: entry.ip, kind, requests: 0, attack_hits: 0, errors: 0, login_posts: 0, flood_requests: 0, hosts: [], sample_paths: [], attack_paths: [],
        last_at: new Date(entry.at).toISOString(), country: place.country, city: place.city, network_org: place.network_org, user_agent: entry.userAgent || null };
      minutes.set(key, minute);
    }
    if (severity[kind] > severity[minute.kind]) minute.kind = kind;
    minute.requests += 1;
    if (kind === "ataque") {
      minute.attack_hits += 1;
      if (minute.attack_paths.length < 8 && !minute.attack_paths.includes(entry.path)) minute.attack_paths.push(entry.path);
    }
    if (entry.status >= 400) minute.errors += 1;
    if (entry.method === "POST" && loginPath.test(entry.path)) minute.login_posts += 1;
    if (!exemptFromFlood.test(entry.path) && !exemptHosts.test(entry.host) && !staticAsset.test(entry.path)) minute.flood_requests += 1;
    const host = /^\d{1,3}(\.\d{1,3}){3}$|^\[?[0-9a-f:]+\]?$/i.test(entry.host) ? "IP direto" : entry.host || "sem host";
    if (!minute.hosts.includes(host)) minute.hosts.push(host);
    if (minute.sample_paths.length < 8 && !minute.sample_paths.includes(entry.path)) minute.sample_paths.push(entry.path);
    if (entry.at > Date.parse(minute.last_at)) minute.last_at = new Date(entry.at).toISOString();
    if (!minute.user_agent && entry.userAgent) minute.user_agent = entry.userAgent;
  }
  return [...minutes.values()];
}

export type EdgeBlockDecision = { ip: string; reason: string; hours: number | null };

/** Which IPs to block now. Allowlisted IPs and verified crawlers are never blocked. */
export function decideEdgeBlocks(minutes: EdgeMinute[], input: { isAllowed: (ip: string) => boolean; activeBlocks: Set<string>; recentBlockCount: (ip: string) => number }) {
  const decisions = new Map<string, EdgeBlockDecision>();
  for (const minute of minutes) {
    if (decisions.has(minute.ip) || input.activeBlocks.has(minute.ip) || input.isAllowed(minute.ip) || minute.kind === "robo_conhecido") continue;
    const repeat = input.recentBlockCount(minute.ip) >= 2;
    if (minute.attack_hits > 0) {
      decisions.set(minute.ip, { ip: minute.ip, hours: repeat ? 24 * 30 : 24, reason: `Tentou caminhos de invasão: ${minute.attack_paths.slice(0, 3).join(", ")}` });
    } else if (minute.login_posts > edgeLimits.loginPostsPerMinute) {
      decisions.set(minute.ip, { ip: minute.ip, hours: repeat ? 24 : 1, reason: `Muitas tentativas de login: ${minute.login_posts} em 1 minuto` });
    } else if (minute.flood_requests > edgeLimits.floodPerMinute) {
      decisions.set(minute.ip, { ip: minute.ip, hours: repeat ? 24 : 1, reason: `Excesso de pedidos: ${minute.flood_requests} em 1 minuto` });
    }
  }
  return [...decisions.values()];
}

/** IPv4 CIDR or exact match (IPv6 exact). */
export function ipMatches(ip: string, rule: string) {
  if (!rule.includes("/")) return ip === rule;
  const [base, bitsText] = rule.split("/");
  const bits = Number(bitsText);
  const toNumber = (value: string) => {
    const parts = value.split(".").map(Number);
    return parts.length === 4 && parts.every(part => Number.isInteger(part) && part >= 0 && part <= 255) ? ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3] : null;
  };
  const a = toNumber(ip);
  const b = toNumber(base);
  if (a === null || b === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return ((a & mask) >>> 0) === ((b & mask) >>> 0);
}

function readNewLines(path: string, fileId: string | null, offset: number) {
  if (!existsSync(path)) return null;
  const stat = statSync(path);
  const currentId = `${stat.dev}:${stat.ino}`;
  let start = currentId === fileId && stat.size >= offset ? offset : 0;
  // First run on a big file: start near the end instead of replaying days of history.
  if (!fileId && stat.size > maxReadBytes) start = stat.size - maxReadBytes;
  const length = Math.min(stat.size - start, maxReadBytes);
  if (length <= 0) return { fileId: currentId, offset: start, lines: [] as string[] };
  const buffer = Buffer.alloc(length);
  const handle = openSync(path, "r");
  try {
    readSync(handle, buffer, 0, length, start);
  } finally {
    closeSync(handle);
  }
  const lastBreak = buffer.lastIndexOf(10);
  if (lastBreak < 0) return { fileId: currentId, offset: start, lines: [] as string[] };
  const text = buffer.subarray(0, lastBreak + 1).toString("utf8");
  const lines = text.split("\n").filter(Boolean);
  // A partial first line after jumping into the middle of the file is skipped by the parser.
  return { fileId: currentId, offset: start + lastBreak + 1, lines };
}

export async function collectEdgeTraffic(client: SupabaseClient) {
  const path = process.env.EDGE_ACCESS_LOG_PATH?.trim() || defaultLogPath;
  const { data: state } = await client.from("edge_guard_state").select("log_file_id,log_offset").eq("id", 1).maybeSingle();
  const read = readNewLines(path, (state?.log_file_id as string | null) ?? null, Number(state?.log_offset ?? 0));
  if (!read) return { status: "no_log_file", path };

  const entries = read.lines.map(parseEdgeLogLine).filter((entry): entry is EdgeLogEntry => Boolean(entry) && !isInternalTraffic((entry as EdgeLogEntry).ip));
  const cache = new Map<string, { country: string | null; city: string | null; network_org: string | null; datacenter: boolean }>();
  const lookup = (ip: string) => {
    let found = cache.get(ip);
    if (!found) {
      const location = lookupIpLocation(ip);
      const network = lookupIpNetwork(ip);
      found = { country: location?.country ?? null, city: location?.city ?? null, network_org: network?.organization ?? null, datacenter: Boolean(network?.datacenter) };
      cache.set(ip, found);
    }
    return found;
  };
  const minutes = aggregateEdgeEntries(entries, lookup);

  for (let index = 0; index < minutes.length; index += 500) {
    const chunk = minutes.slice(index, index + 500);
    const { error } = await client.rpc("record_edge_traffic", { p: chunk });
    if (error) throw new Error(`record_edge_traffic: ${error.message}`);
  }

  let blocked = 0;
  if (minutes.length) {
    const ips = [...new Set(minutes.map(minute => minute.ip))];
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [{ data: allow }, { data: blocks }] = await Promise.all([
      client.from("edge_ip_allowlist").select("ip"),
      client.from("edge_ip_blocks").select("ip,lifted_at,expires_at,created_at").in("ip", ips.slice(0, 1000)).gte("created_at", since),
    ]);
    const allowRules = (allow ?? []).map(row => String(row.ip));
    const now = Date.now();
    const activeBlocks = new Set((blocks ?? []).filter(row => !row.lifted_at && (!row.expires_at || Date.parse(String(row.expires_at)) > now)).map(row => String(row.ip)));
    const counts = new Map<string, number>();
    for (const row of blocks ?? []) counts.set(String(row.ip), (counts.get(String(row.ip)) ?? 0) + 1);
    const decisions = decideEdgeBlocks(minutes, {
      isAllowed: ip => allowRules.some(rule => ipMatches(ip, rule)),
      activeBlocks,
      recentBlockCount: ip => counts.get(ip) ?? 0,
    });
    if (decisions.length) {
      const { error } = await client.from("edge_ip_blocks").insert(decisions.map(decision => ({
        ip: decision.ip, reason: decision.reason, source: "automatico",
        expires_at: decision.hours ? new Date(now + decision.hours * 3_600_000).toISOString() : null,
      })));
      if (error) throw new Error(`edge_ip_blocks: ${error.message}`);
      blocked = decisions.length;
    }
  }

  await client.from("edge_guard_state").update({ log_file_id: read.fileId, log_offset: read.offset, collected_at: new Date().toISOString() }).eq("id", 1);

  if (new Date().getUTCMinutes() === 7) {
    await client.from("edge_traffic_minutes").delete().lt("bucket", new Date(Date.now() - 30 * 86_400_000).toISOString());
    await client.from("edge_ips").delete().lt("last_seen_at", new Date(Date.now() - 180 * 86_400_000).toISOString());
  }

  return { status: "collected", lines: read.lines.length, requests: entries.length, ips: cache.size, minutes: minutes.length, blocked };
}
