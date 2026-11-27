import { searchGET, searchPOST } from "@/lib/analytics/search-route";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = (request: Request) => searchGET(request, false);
export const POST = searchPOST;
