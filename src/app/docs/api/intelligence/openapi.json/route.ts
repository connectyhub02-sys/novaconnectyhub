import {intelligenceOpenApi} from '@/lib/intelligence/openapi';
export const dynamic='force-static';
export function GET(){return Response.json(intelligenceOpenApi,{headers:{'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});}
