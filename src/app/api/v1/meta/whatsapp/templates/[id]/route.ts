import { extendedEndpoint } from "@/lib/connectyhub-api/meta-extended";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request:Request, context:{params:Promise<{id:string}>}) {
  return extendedEndpoint(request,"template",(await context.params).id);
}

export async function PATCH(request:Request, context:{params:Promise<{id:string}>}) {
  return extendedEndpoint(request,"edit_template",(await context.params).id);
}

export async function DELETE(request:Request, context:{params:Promise<{id:string}>}) {
  return extendedEndpoint(request,"delete_template",(await context.params).id);
}
