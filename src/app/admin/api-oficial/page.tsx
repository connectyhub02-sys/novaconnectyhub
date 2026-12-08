import {connection} from "next/server";
import {redirect} from "next/navigation";
import {getCurrentWorkspace} from "@/lib/supabase/profile";
import {OfficialApiConsole} from "@/components/connectyhub-os/official-api-console";
export const metadata={title:"API oficial WhatsApp | ConnectyHub"};
export default async function Page(){
 await connection();const workspace=await getCurrentWorkspace();
 if(!workspace)redirect("/login");
 if(!workspace.profile.isPlatformAdmin)redirect("/dashboard/api-oficial");
 return <OfficialApiConsole admin={true}/>;
}
