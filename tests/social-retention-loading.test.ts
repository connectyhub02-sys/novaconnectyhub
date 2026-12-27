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
function hooks(overview:unknown,at=1){let calls=0;return {useState:(initial:unknown)=>[calls++===at?overview:typeof initial==='function'?initial():initial,vi.fn()],useEffect:()=>{},useCallback:(fn:unknown)=>fn,useRef:(current:unknown)=>({current})};}
it('removes manual retention choices from the video publishing composer and from the page of recent files',()=>{
 const subject=serverModuleHarness<typeof import('@/components/connectyhub-os/social-publishing-console')>('src/components/connectyhub-os/social-publishing-console.tsx',{
  react:hooks(null,0),'react/jsx-runtime':jsxRuntime,'./media-retention-choice':{MediaRetentionChoice:Choice},
  './social-video-studio-composer':{SocialVideoStudioComposer:()=>null},
  '@/lib/social/policy':{socialPath:()=>'/admin/redes-sociais/contas'},
  'radix-ui':{Dialog:{}},'next/navigation':{useRouter:()=>({})},'@/lib/social/publishing-policy':{targets:[]},'@/lib/social/content-view':{legacyContent:()=>[]},
 });
 const composerTree=subject.SocialPublishingConsole({shell:'admin',companyId:'fixture',area:'publicacoes',canManage:true,initialCompose:true});
 expect(findChoice(composerTree)).toBeUndefined();
 const libraryTree=subject.SocialPublishingConsole({shell:'admin',companyId:'fixture',area:'biblioteca',canManage:true,initialCompose:false});
 expect(findChoice(libraryTree)).toBeUndefined();
});
it('never offers to keep an uploaded video',()=>{
 const subject=serverModuleHarness<typeof import('@/components/connectyhub-os/social-video-upload')>('src/components/connectyhub-os/social-video-upload.tsx',{
  react:hooks({enabled:true,maxBytes:1,uploads:[]}),'react/jsx-runtime':jsxRuntime,'./media-retention-choice':{MediaRetentionChoice:Choice},
 });
 expect(findChoice(subject.SocialVideoUpload({shell:'client',companyId:'fixture',canManage:true,onReady:vi.fn()}))).toBeUndefined();
});
