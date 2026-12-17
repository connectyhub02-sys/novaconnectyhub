import {getCurrentWorkspace} from "@/lib/supabase/profile";
import {getAdminAssistedAccess} from "@/lib/admin-assisted-access";
import {createServiceClient} from "@/lib/supabase/service";
import {deviceId} from "@/lib/max-internal";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex","Vary":"Cookie, X-Max-Panel-Device"};
const deny=()=>Response.json({error:"Sessão do painel não confirmada."},{status:403,headers});

// Read the effective browser session only. This is not a login or an authorization
// credential. The desktop separately checks its signed binding before each command.
// Business actions must continue to pass the existing route and RLS checks.
export async function GET(request:Request) {
  const id=request.headers.get("x-max-panel-device")??"";
  if(!deviceId.test(id)||new URL(request.url).search||request.headers.get("sec-fetch-site")!=="same-origin")return deny();
  try{
    const workspace=await getCurrentWorkspace({allowRestricted:true});
    if(!workspace)return deny();
    const admin=workspace.profile.isPlatformAdmin;
    const assisted=admin?null:await getAdminAssistedAccess(workspace);
    if(!admin&&(!assisted||!workspace.organization||!workspace.accountOrganization||
      assisted.targetUserId!==workspace.user.id||!(Date.parse(assisted.expiresAt)>Date.now())))return deny();
    const actor=admin?workspace.user.id:assisted?.adminUserId;
    if(!actor)return deny();
    const service=createServiceClient();
    const [device,owner]=await Promise.all([
      service.from("max_internal_identity").select("id").eq("id",id).eq("actor_id",actor)
        .eq("operations_enabled",true).eq("full_access",true).is("revoked_at",null).gt("expires_at",new Date().toISOString()).maybeSingle(),
      service.from("profiles").select("id").eq("id",actor).eq("is_platform_admin",true).maybeSingle(),
    ]);
    if(device.error||owner.error||!device.data||!owner.data)return deny();
    return Response.json({
      mode:admin?"admin":"client",
      organizationId:admin?null:workspace.organization?.id,
      accountId:admin?null:workspace.accountOrganization?.id,
      company:admin?"ConnectyHub":workspace.organization?.name,
      expiresAt:assisted?.expiresAt??null
    },{headers});
  }catch{return deny()}
}
