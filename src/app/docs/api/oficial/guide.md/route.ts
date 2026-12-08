import {officialApiGuide} from "@/lib/connectyhub-api/official-documentation";
export function GET() { return new Response(officialApiGuide,{headers:{"Content-Type":"text/markdown; charset=utf-8"}}); }
