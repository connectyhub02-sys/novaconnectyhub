import {NextResponse,type NextRequest} from 'next/server';
import {createServiceClient} from '@/lib/supabase/service';
import {loadSocialConfig} from '@/lib/social/providers';
import {verifySocialSignedRequest} from '@/lib/social/signed-request';

export async function POST(request:NextRequest) {
  try{
    if(Number(request.headers.get('content-length')??0)>16384)return NextResponse.json({error:'Payload too large'},{status:413});
    const raw=await request.text();if(raw.length>16384)return NextResponse.json({error:'Payload too large'},{status:413});
    const signed=new URLSearchParams(raw).get('signed_request')??'';
    const client=createServiceClient(),config=await loadSocialConfig('threads',client);
    if(!config)return NextResponse.json({error:'Unavailable'},{status:503});
    const payload=verifySocialSignedRequest(signed,config.clientSecret);
    // Only the app-scoped subject signed by Meta can revoke these connections.
    // Deletion triggers erase provider caches, receipts and pending OAuth attempts.
    const result=await client.from('social_connections').delete().eq('provider','threads').contains('accounts',[{id:payload.userId}]);
    if(result.error)return NextResponse.json({error:'Retry later'},{status:503});
    return NextResponse.json({success:true},{headers:{'Cache-Control':'no-store'}});
  }catch{return NextResponse.json({error:'Invalid request'},{status:400,headers:{'Cache-Control':'no-store'}});}
}
