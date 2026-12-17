import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { socialNavigation } from "../src/lib/social/policy";
import { panelNavigation } from "../src/lib/ui/panel-navigation";
import { serverModuleHarness } from "./helpers/server-module-harness";

const retired = ["/admin/producao-videos", "/dashboard/meus-videos"];
it("removes production from both menus and search, keeping social publishing", () => {
  const shell = readFileSync("src/components/connectyhub-os/connecty-shell.tsx","utf8");
  for (const path of retired) {
    expect(shell).not.toContain(path);
    expect(panelNavigation[path]).toBeUndefined();
  }
  for (const mode of ["admin","client"] as const) {
    expect(shell).toContain('socialNavigation("'+mode+'")');
    const links = socialNavigation(mode);
    expect(links.map(x=>x.key)).toEqual(expect.arrayContaining(["publicacoes","biblioteca","calendario"]));
    expect(links.every(x=>!x.href.includes("videos"))).toBe(true);
  }
});

function historyPage(path:string,admin:boolean,history:boolean) {
  const eq = vi.fn().mockReturnThis();
  const db = { from:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),eq,
    limit:vi.fn().mockResolvedValue({data:history?[{id:"order"}]:[],error:null}) };
  const page = serverModuleHarness<{default:()=>Promise<unknown>}>("src/app"+path+"/page.tsx",{
    "next/navigation":{redirect:(url:string)=>{throw Error(url)}},
    "@/lib/supabase/profile":{getCurrentWorkspace:async()=>({user:{id:"buyer"},profile:{isPlatformAdmin:admin}})},
    "@/lib/supabase/service":{createServiceClient:()=>db},
    "@/components/connectyhub-os/connecty-shell":{ConnectyShell:"shell"},
    "@/components/connectyhub-os/video-service-console":{VideoServiceConsole:"orders"},
    "@/lib/social/policy":{socialPath:()=>"/admin/redes-sociais/publicacoes"},
    "react/jsx-runtime":{jsx:(_type:string,props:unknown)=>props},
  });
  return {run:page.default,db};
}
it("redirects buyers without purchases and filters the history by owner",async()=>{
  const p=historyPage(retired[1],false,false);
  await expect(p.run()).rejects.toThrow("/dashboard/meus-produtos");
  expect(p.db.eq).toHaveBeenCalledWith("buyer_id","buyer");
  await expect(historyPage(retired[1],false,true).run()).resolves.toBeDefined();
});
it("checks the administrator before looking up any historical purchase",async()=>{
  const denied=historyPage(retired[0],false,true);
  await expect(denied.run()).rejects.toThrow("/login");
  expect(denied.db.from).not.toHaveBeenCalled();
  await expect(historyPage(retired[0],true,false).run()).rejects.toThrow("/admin/redes-sociais/publicacoes");
  await expect(historyPage(retired[0],true,true).run()).resolves.toBeDefined();
});
