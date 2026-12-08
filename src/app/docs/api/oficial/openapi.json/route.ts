import {officialOpenApi} from "@/lib/connectyhub-api/official-documentation";
export function GET() { return Response.json(officialOpenApi); }
