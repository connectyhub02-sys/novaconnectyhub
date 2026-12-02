import { expect, it, vi } from 'vitest';
import * as jsxRuntime from 'react/jsx-runtime';
import type { ReactElement, ReactNode } from 'react';
import { serverModuleHarness } from './helpers/server-module-harness';
const Choice=()=>null;
function findChoice(node:ReactNode):ReactElement<{disabled:boolean}>|undefined {
 if(Array.isArray(node)) return node.map(findChoice).find(Boolean);
 if(!node || typeof node!=='object' || !('props' in node))return;
 const element=node as ReactElement<{children?:ReactNode;disabled:boolean}>;
 return element.type===Choice?element:findChoice(element.props.children);
}
function hooks(overview:unknown){let calls=0;return {useState:(initial:unknown)=>[calls++===1?overview:typeof initial==='function'?initial():initial,vi.fn()],useEffect:()=>{},useCallback:(fn:unknown)=>fn,useRef:(current:unknown)=>({current})};}
it('removes manual retention choices from the video publishing composer and keeps it disabled in biblioteca until capabilities arrive',()=>{
 const subject=serverModuleHarness<typeof import('@/components/connectyhub-os/social-publishing-console')>('src/components/connectyhub-os/social-publishing-console.tsx',{
  react:hooks(null),'react/jsx-runtime':jsxRuntime,'./media-retention-choice':{MediaRetentionChoice:Choice},
  './social-video-studio-composer':{SocialVideoStudioComposer:()=>null},
  '@/lib/social/policy':{socialPath:()=>'/admin/redes-sociais/contas'},
  'radix-ui':{Dialog:{}},'next/navigation':{useRouter:()=>({})},'@/lib/social/publishing-policy':{targets:[]},'@/lib/social/content-view':{legacyContent:()=>[]},
 });
 const composerTree=subject.SocialPublishingConsole({shell:'admin',companyId:'fixture',area:'publicacoes',canManage:true,initialCompose:true});
 expect(findChoice(composerTree)).toBeUndefined();
 const libraryTree=subject.SocialPublishingConsole({shell:'admin',companyId:'fixture',area:'biblioteca',canManage:true,initialCompose:false});
 expect(findChoice(libraryTree)?.props.disabled).toBe(true);
});
it.each([null,{enabled:false,maxBytes:1,uploads:[]}])('keeps retention disabled until resumable upload is available (%j)',state=>{
 const subject=serverModuleHarness<typeof import('@/components/connectyhub-os/social-video-upload')>('src/components/connectyhub-os/social-video-upload.tsx',{
  react:hooks(state),'react/jsx-runtime':jsxRuntime,'./media-retention-choice':{MediaRetentionChoice:Choice},
 });
 const tree=subject.SocialVideoUpload({shell:'client',companyId:'fixture',canManage:true,onReady:vi.fn()});
 expect(findChoice(tree)?.props.disabled).toBe(true);
});
it('allows the choice after upload capabilities have loaded',()=>{
 const subject=serverModuleHarness<typeof import('@/components/connectyhub-os/social-video-upload')>('src/components/connectyhub-os/social-video-upload.tsx',{
  react:hooks({enabled:true,maxBytes:1,uploads:[]}),'react/jsx-runtime':jsxRuntime,'./media-retention-choice':{MediaRetentionChoice:Choice},
 });
 expect(findChoice(subject.SocialVideoUpload({shell:'client',companyId:'fixture',canManage:true,onReady:vi.fn()}))?.props.disabled).toBe(false);
});

