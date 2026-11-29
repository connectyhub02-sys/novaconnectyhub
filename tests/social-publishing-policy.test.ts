import {it,expect} from 'vitest';
import {parseSocialDraft,videoBlocks,validateCreator,postStatus,type VideoCheck} from '@/lib/social/publishing-policy';
const base={mediaId:'11111111-1111-4111-8111-111111111111',title:'Vídeo',caption:'Legenda',targets:['youtube'],timezone:'America/Sao_Paulo',youtube:{privacy:'private',madeForKids:false,synthetic:false}};
const check:VideoCheck={version:1,duration:30,width:1080,height:1920,fps:30,videoCodec:'h264',audioCodec:'aac',sha256:'hash',warnings:[]};
it('validates YouTube descriptions in UTF-8 bytes and respects per-network overrides',()=>{
 expect(()=>parseSocialDraft({...base,caption:'á'.repeat(2500)})).not.toThrow();
 expect(()=>parseSocialDraft({...base,caption:'á'.repeat(2501)})).toThrow('UTF-8');
 expect(()=>parseSocialDraft({...base,caption:'Texto <inválido>'})).toThrow('sem < ou >');
 expect(()=>parseSocialDraft({...base,caption:'á'.repeat(2501),captions:{youtube:'Descrição específica'}})).not.toThrow();
});
it('requires explicit YouTube child-audience and privacy fields',()=>{expect(()=>parseSocialDraft({...base,youtube:{privacy:'public'}})).toThrow();expect(parseSocialDraft(base).youtube.madeForKids).toBe(false);});
it('preserves common captions and validates per-network limits',()=>{expect(parseSocialDraft(base).captions).toEqual({});expect(()=>parseSocialDraft({...base,targets:['instagram'],caption:'x'.repeat(2201)})).toThrow();});
it('blocks incompatible files only for affected destinations',()=>{expect(videoBlocks({...check,duration:100},'facebook')).toHaveLength(1);expect(videoBlocks({...check,duration:100},'youtube')).toEqual([]);expect(videoBlocks({...check,audioCodec:null},'tiktok')).toEqual([]);expect(videoBlocks({...check,videoCodec:'hevc'},'youtube')).toHaveLength(1);});
it('requires TikTok consent, current privacy and current interaction permissions',()=>{const draft=parseSocialDraft({...base,targets:['tiktok'],tiktok:{privacy:'SELF_ONLY',comments:false,duet:false,stitch:false,ownBrand:false,branded:false,consent:true}});const info={creator_username:'user',creator_nickname:'User',privacy_level_options:['SELF_ONLY'],comment_disabled:true,duet_disabled:true,stitch_disabled:true,max_video_post_duration_sec:60};expect(()=>validateCreator(draft,info,check)).not.toThrow();expect(()=>validateCreator({...draft,tiktok:{...draft.tiktok,comments:true}},info,check)).toThrow();expect(()=>validateCreator({...draft,tiktok:{...draft.tiktok,branded:true}},info,check)).toThrow();expect(()=>validateCreator(draft,{...info,privacy_level_options:['PUBLIC_TO_EVERYONE']},check)).toThrow();});
it('reports partial publication without hiding unsuccessful destinations',()=>{expect(postStatus([{status:'published'},{status:'failed'}],'approved')).toBe('Publicação parcial');expect(postStatus([{status:'uncertain'}],'approved')).toBe('Conferência necessária');});

it('normalizes YouTube tags and enforces the provider separator and quoted-space budget',()=>{
 const withTags=(tags:unknown)=>({...base,youtube:{...base.youtube,tags}});
 expect(parseSocialDraft(withTags([' marketing ','vendas online','marketing',''])).youtube.tags).toEqual(['marketing','vendas online']);
 expect(()=>parseSocialDraft(withTags(['x'.repeat(500)]))).not.toThrow();
 expect(()=>parseSocialDraft(withTags(['x'.repeat(498),'y']))).not.toThrow();
 expect(()=>parseSocialDraft(withTags(['x'.repeat(499),'y']))).toThrow('500');
 expect(()=>parseSocialDraft(withTags(['x'.repeat(497)+' y']))).toThrow('500');
 expect(()=>parseSocialDraft(withTags([123]))).toThrow('tags');
 expect(parseSocialDraft(base).caption).toBe(base.caption);
});
