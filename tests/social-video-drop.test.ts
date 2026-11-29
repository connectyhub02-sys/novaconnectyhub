import { expect, it, vi } from 'vitest';
import * as jsxRuntime from 'react/jsx-runtime';
import type { DragEvent, HTMLAttributes, ReactElement } from 'react';
import { serverModuleHarness } from './helpers/server-module-harness';
function drop(names: string[], disabled=false) {
 const select=vi.fn(),set=vi.fn(),preventDefault=vi.fn();
 const subject=serverModuleHarness<typeof import('@/components/connectyhub-os/social-video-file-picker')>('src/components/connectyhub-os/social-video-file-picker.tsx',{
  react:{useRef:(current:unknown)=>({current}),useState:(value:unknown)=>[value,set]},'react/jsx-runtime':jsxRuntime,'lucide-react':{Upload:()=>null},
 });
 const tree=subject.SocialVideoFilePicker({disabled,onSelect:select}) as ReactElement<HTMLAttributes<HTMLDivElement>>;
 tree.props.onDrop!({preventDefault,dataTransfer:{files:names.map(name=>({name}))}} as unknown as DragEvent<HTMLDivElement>);
 return {select,set,preventDefault};
}
it('a dropped MP4 follows the same upload callback',()=>{const f=drop(['clip.MP4']);expect(f.select).toHaveBeenCalledWith({name:'clip.MP4'});expect(f.preventDefault).toHaveBeenCalled();});
it('does not navigate away or upload when disabled',()=>{const f=drop(['clip.mp4'],true);expect(f.select).not.toHaveBeenCalled();expect(f.preventDefault).toHaveBeenCalled();});
it('rejects multiple files without silently discarding files',()=>{const f=drop(['one.mp4','two.mp4']);expect(f.select).not.toHaveBeenCalled();expect(f.set).toHaveBeenCalledWith('Envie um vídeo por vez.');});
it('rejects unsupported drops',()=>{const f=drop(['image.png']);expect(f.select).not.toHaveBeenCalled();expect(f.set).toHaveBeenCalledWith('Selecione um vídeo no formato MP4.');});
it('rejects directory or empty drops',()=>{expect(drop([]).select).not.toHaveBeenCalled();});
