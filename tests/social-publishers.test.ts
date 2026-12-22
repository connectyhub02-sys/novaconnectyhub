import {afterEach,beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/security/credentials-crypto',()=>({decryptCredentialValue:(s:string)=>s}));
vi.mock('@/lib/social/connections',()=>({changeSocialConnection:vi.fn()}));
vi.mock('@/lib/social/media',()=>({socialVideoBytes:vi.fn(async()=>Buffer.alloc(20)),socialVideoRange:vi.fn(async(_media:unknown,start:number,end:number)=>Buffer.alloc(end-start))}));
vi.mock('@/lib/meta/organic-publishing',()=>({loadMetaOrganicCredentials:vi.fn(),sendMetaOrganicGraphRequest:vi.fn()}));
vi.mock('@/lib/meta/launch-status',()=>({metaFeatureLaunchPaused:false}));
import {advanceSocialDelivery,creatorInfo,type Delivery,type Progress} from '@/lib/social/publishers';
import {socialVideoBytes,socialVideoRange} from '@/lib/social/media';
import {parseSocialDraft,type VideoCheck} from '@/lib/social/publishing-policy';
import {loadMetaOrganicCredentials,sendMetaOrganicGraphRequest} from '@/lib/meta/organic-publishing';
const fetcher=vi.fn();
beforeEach(()=>{vi.stubEnv('TIKTOK_OAUTH_ORGANIZATIONS','org');vi.stubGlobal('fetch',fetcher);fetcher.mockReset();vi.mocked(socialVideoBytes).mockClear();vi.mocked(socialVideoRange).mockClear();});
afterEach(()=>vi.unstubAllEnvs());
const draft=parseSocialDraft({mediaId:'11111111-1111-4111-8111-111111111111',title:'Vídeo',caption:'Legenda',targets:['youtube'],timezone:'America/Sao_Paulo',youtube:{privacy:'private',madeForKids:false,synthetic:false},tiktok:{privacy:'SELF_ONLY',comments:false,duet:false,stitch:false,ownBrand:false,branded:false,consent:true}});
const check:VideoCheck={version:1,duration:30,width:1080,height:1920,fps:30,videoCodec:'h264',audioCodec:'aac',sha256:'hash',warnings:[]};
const media={id:draft.mediaId,title:'Video',metadata:{},url:'https://media.example.com/owned.mp4',size:20,check};
function args(target:'youtube'|'tiktok',progress:Progress={}){
 const data={id:'connection',status:'connected',selected_account_id:'account',encrypted_tokens:JSON.stringify({accessToken:'private-token',expiresAt:Date.now()+999999})};
 const query={select:()=>query,eq:()=>query,single:async()=>({data,error:null})};
 const delivery={id:'delivery',organization_id:'org',post_id:'post',target,account_id:'account',connection_id:'connection',progress,lease_id:'lease',attempts:1,created_at:new Date().toISOString()} satisfies Delivery;
 const save=vi.fn(async()=>{});
 return {client:{from:()=>query} as never,delivery,draft,media,save};
}
const response=(body:unknown,status=200,headers?:Record<string,string>)=>new Response(body===null?null:JSON.stringify(body),{status,headers});
it('blocks the conventional Facebook connector before credentials or remote requests while disabled',async()=>{
 vi.stubEnv('FACEBOOK_VIDEO_PUBLISHING_ENABLED','false');
 const a=args('youtube');
 await expect(advanceSocialDelivery({...a,delivery:{...a.delivery,target:'facebook'},draft:{...draft,facebookFormat:'video'}})).rejects.toThrow('homologação');
 expect(loadMetaOrganicCredentials).not.toHaveBeenCalled();expect(fetcher).not.toHaveBeenCalled();vi.unstubAllEnvs();
});
it('keeps direct posting private until audited, including jobs approved earlier',async()=>{
 vi.stubEnv('TIKTOK_DIRECT_POST_AUDITED','false');
 const data={privacy_level_options:['PUBLIC_TO_EVERYONE','SELF_ONLY'],max_video_post_duration_sec:60};
 fetcher.mockImplementation(async()=>response({error:{code:'ok'},data}));
 expect(await creatorInfo('test')).toMatchObject({privateOnlyUntilAudit:true,privacy_level_options:['SELF_ONLY']});
 const a=args('tiktok');
 await expect(advanceSocialDelivery({...a,draft:{...draft,tiktok:{...draft.tiktok,privacy:'PUBLIC_TO_EVERYONE'}}})).rejects.toThrow('privacidade');
 expect(a.save).not.toHaveBeenCalled();
 expect(fetcher.mock.calls.every(([url])=>String(url).includes('creator_info/query'))).toBe(true);
 vi.stubEnv('TIKTOK_DIRECT_POST_AUDITED','true');
 expect(await creatorInfo('test')).toEqual(data);
});
it('checkpoints TikTok before sending and never repeats an uncertain init',async()=>{
 const a=args('tiktok');fetcher.mockResolvedValueOnce(response({error:{code:'ok'},data:{privacy_level_options:['SELF_ONLY'],max_video_post_duration_sec:60}})).mockRejectedValueOnce(Error('network interrupted'));
 await expect(advanceSocialDelivery(a)).rejects.toThrow('network');expect(a.delivery.progress.phase).toBe('sending');expect(a.save).toHaveBeenCalled();fetcher.mockClear();await expect(advanceSocialDelivery(a)).rejects.toThrow('incerto');expect(fetcher).not.toHaveBeenCalled();
});
it('polls a recorded TikTok id without creating another post',async()=>{const a=args('tiktok',{publishId:'p',phase:'processing'});fetcher.mockResolvedValue(response({error:{code:'ok'},data:{status:'PUBLISH_COMPLETE',publicaly_available_post_id:[]}}));expect(await advanceSocialDelivery(a)).toMatchObject({done:true,id:'p',url:null});expect(fetcher.mock.calls[0][0]).toContain('status/fetch');});
it('resumes YouTube at the server offset after interruption',async()=>{const a=args('youtube',{session:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=secret',offset:0,phase:'uploading'});fetcher.mockResolvedValueOnce(response(null,308,{range:'bytes=0-9'})).mockResolvedValueOnce(response({id:'video'}));expect(await advanceSocialDelivery(a)).toMatchObject({done:false});expect(fetcher).toHaveBeenCalledTimes(2);expect(fetcher.mock.calls[1][1].headers['Content-Range']).toBe('bytes 10-19/20');expect(a.delivery.progress.videoId).toBe('video');});
it('recovers a completed upload response without resending bytes',async()=>{const a=args('youtube',{session:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=secret',phase:'uploading'});fetcher.mockResolvedValueOnce(response({id:'existing'}));await advanceSocialDelivery(a);expect(fetcher).toHaveBeenCalledTimes(1);expect(a.delivery.progress.videoId).toBe('existing');});
it('does not assume acceptance when YouTube returns 308 without Range',async()=>{const a=args('youtube',{session:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=secret',phase:'uploading',offset:0});fetcher.mockResolvedValueOnce(response(null,308)).mockResolvedValueOnce(response(null,308));await expect(advanceSocialDelivery(a)).rejects.toThrow('progresso');expect(a.delivery.progress.offset).toBe(0);});
it('uploads a resumed multipart source in bounded ranges without reading the full file',async()=>{
 const chunk=8*1024*1024,a=args('youtube',{session:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=secret',phase:'uploading',offset:0});
 const source={...a.media,size:chunk*2+20,metadata:{social_upload_hashes:['a','b','c']}};
 fetcher.mockResolvedValueOnce(response(null,308,{range:`bytes=0-${chunk-1}`})).mockResolvedValueOnce(response(null,308,{range:`bytes=0-${chunk*2-1}`})).mockResolvedValueOnce(response({id:'video'}));
 await advanceSocialDelivery({...a,media:source});expect(socialVideoBytes).not.toHaveBeenCalled();expect(socialVideoRange).toHaveBeenCalledTimes(2);expect(socialVideoRange).toHaveBeenNthCalledWith(1,source,chunk,chunk*2);expect(socialVideoRange).toHaveBeenNthCalledWith(2,source,chunk*2,chunk*2+20);
});
it('does not send bearer credentials to an untrusted upload location',async()=>{const a=args('youtube',{session:'https://attacker.example/upload',phase:'uploading'});await expect(advanceSocialDelivery(a)).rejects.toThrow('inválida');expect(fetcher).not.toHaveBeenCalled();});
it('does not report uploaded YouTube videos as published until processing completes',async()=>{const a=args('youtube',{videoId:'video',phase:'processing'});fetcher.mockResolvedValueOnce(response({items:[{status:{uploadStatus:'uploaded'},processingDetails:{processingStatus:'processing'}}]}));expect(await advanceSocialDelivery(a)).toEqual({done:false});});

it('sends YouTube tags separately and preserves hashtags in the approved description',async()=>{
 const a=args('youtube');
 fetcher.mockResolvedValueOnce(response({items:[{id:'account'}]}))
 .mockResolvedValueOnce(response(null,200,{location:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=example'}))
 .mockResolvedValueOnce(response(null,308))
 .mockResolvedValueOnce(response({id:'video'}));
 await advanceSocialDelivery({...a,draft:{...draft,caption:'Owned test #ConnectyHub',youtube:{...draft.youtube,tags:['ConnectyHub','social media']}}});
 const init=fetcher.mock.calls.find(([url])=>String(url).includes('uploadType=resumable'));
 expect(JSON.parse(init![1].body).snippet).toMatchObject({description:'Owned test #ConnectyHub',tags:['ConnectyHub','social media']});
});

it('sends TikTok AI label, cover frame timestamp and combined hashtags in video/init',async()=>{
 const a=args('tiktok');
 fetcher
  .mockResolvedValueOnce(response({error:{code:'ok'},data:{creator_username:'loja',creator_nickname:'Loja',privacy_level_options:['SELF_ONLY'],comment_disabled:false,duet_disabled:false,stitch_disabled:false,max_video_post_duration_sec:60}}))
  .mockResolvedValueOnce(response({error:{code:'ok'},data:{publish_id:'pub-123'}}));
 await advanceSocialDelivery({
  ...a,
  draft:{...draft,caption:'Lançamento',hashtags:'#connectyhub',tiktok:{...draft.tiktok,isAigc:true,coverTimestampMs:2500}},
 });
 const initCall=fetcher.mock.calls.find(([url])=>String(url).includes('video/init'));
 expect(JSON.parse(initCall![1].body).post_info).toMatchObject({
  title:'Lançamento\n\n#connectyhub',
  is_aigc:true,
  video_cover_timestamp_ms:2500,
 });
});

it('sends YouTube paidProductPlacementDetails and selected categoryId',async()=>{
 const a=args('youtube');
 fetcher.mockResolvedValueOnce(response({items:[{id:'account'}]}))
  .mockResolvedValueOnce(response(null,200,{location:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=example'}))
  .mockResolvedValueOnce(response(null,308))
  .mockResolvedValueOnce(response({id:'video'}));
 await advanceSocialDelivery({
  ...a,
  draft:{...draft,youtube:{...draft.youtube,paidPromotion:true,categoryId:'28'}},
 });
 const init=fetcher.mock.calls.find(([url])=>String(url).includes('uploadType=resumable'));
 expect(String(init![0])).toContain('part=snippet,status,paidProductPlacementDetails');
 expect(JSON.parse(init![1].body)).toMatchObject({
  snippet:{categoryId:'28'},
  paidProductPlacementDetails:{hasPaidProductPlacement:true},
 });
});

it('sends Instagram share_to_feed=false and thumb_offset and Facebook is_ai_generated=true',async()=>{
 vi.mocked(loadMetaOrganicCredentials).mockResolvedValue({
  accessToken:'ig-token',pageAccessToken:'page-token',pageId:'page-1',instagramBusinessId:'ig-1',appSecret:'secret',graphVersion:'v22.0',
 });
 vi.mocked(sendMetaOrganicGraphRequest).mockReset()
  .mockResolvedValueOnce({ok:true,httpStatus:200,data:{id:'container-1'}} as never)
  .mockResolvedValueOnce({ok:true,httpStatus:200,data:{status_code:'IN_PROGRESS'}} as never);
 const a=args('youtube');
 await advanceSocialDelivery({
  ...a,
  delivery:{...a.delivery,target:'instagram',account_id:'ig-1',progress:{}},
  draft:{...draft,targets:['instagram'],instagram:{shareToFeed:false,thumbOffsetMs:3500}},
 });
 expect(vi.mocked(sendMetaOrganicGraphRequest).mock.calls[0][0].body).toMatchObject({
  media_type:'REELS',
  share_to_feed:'false',
  thumb_offset:'3500',
 });

 vi.mocked(sendMetaOrganicGraphRequest).mockReset()
  .mockResolvedValueOnce({ok:true,httpStatus:200,data:{status:{uploading_phase:{status:'complete'}}}} as never)
  .mockResolvedValueOnce({ok:true,httpStatus:200,data:{success:true}} as never);
 await advanceSocialDelivery({
  ...a,
  delivery:{...a.delivery,target:'facebook',account_id:'page-1',progress:{meta:{surface:'facebook_page',accountId:'page-1',phase:'processing',children:[],videoId:'vid-1',uploaded:true}}},
  draft:{...draft,targets:['facebook'],facebookFormat:'reel',facebook:{isAiGenerated:true}},
 });
 expect(vi.mocked(sendMetaOrganicGraphRequest).mock.calls[1][0].body).toMatchObject({
  video_id:'vid-1',
  upload_phase:'finish',
  video_state:'PUBLISHED',
  is_ai_generated:'true',
 });
});
