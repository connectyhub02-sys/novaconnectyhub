import { expect, it, vi } from 'vitest';
import { advanceFacebookVideo, type FacebookVideoProgress } from '@/lib/social/facebook-video';
import { videoCompatibility } from '@/lib/social/video-capabilities';
import { parseSocialDraft, type VideoCheck } from '@/lib/social/publishing-policy';
function fixture(progress: FacebookVideoProgress = {phase:'ready'}) {
 return {pageId:'123', title:'Teste', caption:'Legenda', url:'https://media.example/video.mp4', progress, save:vi.fn(async()=>{}), graph:vi.fn()};
}
it('checkpoints before sending and never repeats an uncertain Facebook upload',async()=>{
 const f=fixture();f.graph.mockRejectedValueOnce(Error('Interrupted'));
 await expect(advanceFacebookVideo(f)).rejects.toThrow('Interrupted');
 expect(f.progress.phase).toBe('sending');expect(f.save).toHaveBeenCalledOnce();
 await expect(advanceFacebookVideo(f)).rejects.toThrow('incerto');expect(f.graph).toHaveBeenCalledOnce();
});
it('records the accepted id and waits for owned video processing without another POST',async()=>{
 const f=fixture();f.graph.mockResolvedValueOnce({id:'456'});
 expect(await advanceFacebookVideo(f)).toMatchObject({done:false,id:'456'});
 expect(f.graph).toHaveBeenCalledWith('/123/videos',expect.objectContaining({file_url:f.url,published:'true'}));
 f.graph.mockResolvedValueOnce({id:'456',from:{id:'123'},status:{video_status:'processing'}});
 expect(await advanceFacebookVideo(f)).toMatchObject({done:false});
 f.graph.mockResolvedValueOnce({id:'456',from:{id:'123'},published:true,status:{video_status:'ready'}});
 expect(await advanceFacebookVideo(f)).toMatchObject({done:true,id:'456'});
 expect(f.graph.mock.calls.slice(1).every(c=>c[2]==='GET')).toBe(true);
});
it('rejects foreign ownership and reported processing failures',async()=>{
 const f=fixture({phase:'processing',id:'456'});
 f.graph.mockResolvedValueOnce({id:'456',from:{id:'other'},status:{video_status:'ready'}});
 await expect(advanceFacebookVideo(f)).rejects.toThrow('Página original');
 f.graph.mockResolvedValueOnce({id:'456',from:{id:'123'},status:{video_status:'error'}});
 await expect(advanceFacebookVideo(f)).rejects.toThrow('recusou');
});
it('keeps Reel rules separate from conservative conventional-video pilot boundaries',()=>{
 const v:VideoCheck={version:2,width:1920,height:1080,duration:1200,fps:30,videoCodec:'h264',audioCodec:'aac',sha256:'fixture',warnings:[],sizeBytes:250*1024**2};
 expect(videoCompatibility(v,'facebook',null,'video').blocks).toEqual([]);
 expect(videoCompatibility(v,'facebook').blocks.length).toBeGreaterThan(0);
 for(const change of [{duration:1200.1},{sizeBytes:250*1024**2+1}])expect(videoCompatibility({...v,...change},'facebook',null,'video').blocks.join()).toContain('20 minutos');
 expect(()=>parseSocialDraft({facebookFormat:'unsupported'})).toThrow();
});

it('does not report a processed unpublished video as published',async()=>{
 const f=fixture({phase:'processing',id:'456'});f.graph.mockResolvedValueOnce({id:'456',from:{id:'123'},published:false,status:{video_status:'ready'}});
 expect(await advanceFacebookVideo(f)).toMatchObject({done:false,id:'456'});
});
