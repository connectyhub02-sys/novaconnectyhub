import 'server-only';
/** A profile was just connected or chosen: its history starts arriving now. Without this the five-minute round starts it. */
export async function askForSync(organizationId:string){
  try{const {inngest}=await import('@/lib/inngest/client');await inngest.send({name:'connectyhub/social.sync.requested',data:{organizationId}});}catch{/* the round picks it up */}
}
