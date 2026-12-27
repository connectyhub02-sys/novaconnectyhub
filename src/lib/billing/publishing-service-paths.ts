/** Exact social routes only. AI/ads, WhatsApp agents and other integrations remain gated. */
export function isPublishingServicePath(path:string){
 return /^\/dashboard\/redes-sociais(?:\/(?:desempenho|publicacoes|calendario|biblioteca|contas))?$/.test(path)
 || /^\/api\/dashboard\/social\/(?:publishing|uploads|content|groups|meta-connection|insights)$/.test(path)
 || /^\/api\/dashboard\/social\/(?:youtube|tiktok)(?:\/callback)?$/.test(path)
 || /^\/api\/dashboard\/integrations\/meta\/(?:connect|callback)$/.test(path)
 || /^\/api\/dashboard\/meta-organic(?:\/media)?$/.test(path);
}
