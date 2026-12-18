import { buildCanonicalUrl } from "@/lib/seo/site";
import { NextResponse } from "next/server";

export function GET(_request: Request) {
  const response = NextResponse.redirect(buildCanonicalUrl("/#planos"), 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
