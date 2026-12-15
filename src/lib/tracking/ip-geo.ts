import "server-only";

import { existsSync, readFileSync, statSync } from "node:fs";
import { Reader, type AsnResponse, type CityResponse } from "mmdb-lib";

export type IpLocation = { city: string | null; region: string | null; country: string | null };

const defaultPath = "/app/data/geoip/city.mmdb";
let cached: { path: string; mtime: number; reader: Reader<CityResponse> } | null = null;
const defaultAsnPath = "/app/data/geoip/asn.mmdb";
let cachedAsn: { path: string; mtime: number; reader: Reader<AsnResponse> } | null = null;

export type IpNetwork = { asn: number | null; organization: string | null; datacenter: boolean };

// Cloud and hosting companies: a "visitor" coming from them is a robot, not a person. Akamai,
// Cloudflare and Fastly are left out on purpose: iCloud Private Relay and WARP carry real people.
const datacenterNetwork = /amazon|\baws\b|google|microsoft|azure|tencent|alibaba|aliyun|huawei|oracle|digitalocean|\bovh|hetzner|linode|vultr|choopa|contabo|scaleway|facebook|meta platforms|leaseweb|hostinger|hostgator|locaweb|kinghost|godaddy|ionos|\bm247|datacamp|cdn77|baidu|bytedance|byteplus|zenlayer|psychz|colocrossing|quadranet|hivelocity|servers\.com|g-core|gcore|yandex|selectel|timeweb|kamatera|upcloud|ucloud|kingsoft|ctyun|hosting|data ?cent(er|re)|\bcloud\b|\bvps\b|\bserver/i;

/** Who owns the IP's network (DB-IP ASN Lite) and whether it is a cloud/hosting company. */
export function lookupIpNetwork(ip: string | null | undefined): IpNetwork | null {
  if (!ip || isPrivateIp(ip)) return null;
  const path = process.env.GEOIP_ASN_DB_PATH?.trim() || defaultAsnPath;
  try {
    if (!existsSync(path)) return null;
    const mtime = statSync(path).mtimeMs;
    if (cachedAsn?.path !== path || cachedAsn.mtime !== mtime) cachedAsn = { path, mtime, reader: new Reader<AsnResponse>(readFileSync(path)) };
    const found = cachedAsn.reader.get(ip);
    if (!found) return null;
    const organization = found.autonomous_system_organization ?? null;
    return { asn: found.autonomous_system_number ?? null, organization, datacenter: isDatacenterNetwork(organization) };
  } catch {
    return null;
  }
}

export function isDatacenterNetwork(organization: string | null | undefined) {
  return Boolean(organization && datacenterNetwork.test(organization));
}

/**
 * Approximate location (city, state, country) from the visitor's IP, read from a local database
 * (DB-IP Lite or GeoLite2 City). The IP never leaves the server. Without the file it returns null.
 */
export function lookupIpLocation(ip: string | null | undefined): IpLocation | null {
  if (!ip || isPrivateIp(ip)) return null;
  const reader = loadReader();
  if (!reader) return null;
  try {
    const found = reader.get(ip);
    if (!found) return null;
    const name = (names?: { readonly [locale: string]: string | undefined } | object) => { const list = names as Record<string, string | undefined> | undefined; return list?.["pt-BR"] ?? list?.en ?? null; };
    const location = {
      city: name(found.city?.names),
      region: found.subdivisions?.[0]?.iso_code ?? name(found.subdivisions?.[0]?.names),
      country: found.country?.iso_code ?? name(found.country?.names),
    };
    return location.city || location.region || location.country ? location : null;
  } catch {
    return null;
  }
}

function loadReader() {
  const path = process.env.GEOIP_CITY_DB_PATH?.trim() || defaultPath;
  try {
    if (!existsSync(path)) return null;
    const mtime = statSync(path).mtimeMs;
    if (cached?.path === path && cached.mtime === mtime) return cached.reader;
    cached = { path, mtime, reader: new Reader<CityResponse>(readFileSync(path)) };
    return cached.reader;
  } catch {
    return null;
  }
}

export function isPrivateIp(ip: string) {
  return /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80:)/i.test(ip.trim());
}
