"use client";

import ui from "./docs-workspace.module.css";
import { useRef, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AiApiDocs, AiDocsNavigation, isAiDocSection } from "./ai-api-docs";
import { OfficialApiDocs, OfficialApiDocsDownloads, OfficialDocsNavigation } from "./official-api-docs";
import { IntegrationApiDocs, IntegrationNavigation } from "./integration-api-docs";
import { ApiDocsProductNavigation } from "./api-docs-navigation";
import { IntelligenceDocs, IntelligenceDocsNavigation } from "./intelligence-docs";
import { VoiceApiDocs, VoiceDocsNavigation } from "./voice-api-docs";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Database,
  Eye,
  EyeOff,
  Download, List, ChevronRight, ArrowLeft,
  History,
  KeyRound,
  Loader2,

  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Cpu,
  Terminal,
  Webhook,
  XCircle,
} from "lucide-react";
import type {
  ApiDocEndpoint,
  ApiDocField,
  ApiDocGroup,
  ApiDocsCatalog,
  ApiDocSchema,
} from "@/lib/connectyhub-api/docs-catalog";

type SelectedDoc =
  | { type: "overview" }
  | { type: "guide"; id: GuideId }
  | { type: "tag"; name: string }
  | { type: "endpoint"; id: string }
  | { type: "schema"; name: string };

type SideTab = "try" | "code";

type TryResult = {
  at: string;
  body: string;
  durationMs: number;
  error?: string;
  headers: Record<string, string>;
  ok: boolean;
  status: number | null;
  statusText: string;
  url: string;
};

type TryHistoryItem = {
  at: string;
  durationMs: number;
  id: string;
  ok: boolean;
  path: string;
  status: string;
};

type RequestUrlResult =
  | { ok: true; url: string }
  | { error: string; ok: false; url: string };

type ParsedBodyResult =
  | { body: string | null; ok: true }
  | { error: string; ok: false };

export function ApiDocsReference({ catalog }: { catalog: ApiDocsCatalog }) {
  const hash = useSyncExternalStore(subscribeDocsHash, () => window.location.hash.slice(1), () => "");
  const aiSection = isAiDocSection(hash) ? hash : null;
  const voiceSection = hash === "voz" || hash.startsWith("voz/");
  const officialSection = hash === "oficial" || hash.startsWith("oficial/");
  const consultationSection = hash === "consultas" || hash.startsWith("consultas/");
  const integrations = hash === "integracoes" || hash.startsWith("integracoes/");
  const activeProduct = integrations ? "integracoes" : aiSection ? "ia" : voiceSection ? "voz" : officialSection ? "oficial" : consultationSection ? "consultas" : "whatsapp";
  const reader = useRef<HTMLDivElement>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SelectedDoc>({ type: "overview" });
  const [sideTab, setSideTab] = useState<SideTab>("try");
  const [baseUrl, setBaseUrl] = useState(() => catalog.baseUrl);
  const [apiToken, setApiToken] = useState("");
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const [schemasOpen, setSchemasOpen] = useState(false);
  useEffect(() => {
    if (reader.current) reader.current.scrollTop = 0;
  }, [hash, selected, consoleOpen]);

  const fileRoot = "/admin/documentacao";
  const files = activeProduct === "consultas" ? "/intelligence" : activeProduct === "whatsapp" ? "" : "/" + activeProduct;

  function selectWhatsApp(doc: SelectedDoc) {
    setSelected(doc);
    setConsoleOpen(false);
    setIndexOpen(false);
    setSideTab("try");
    if (integrations || aiSection || voiceSection || officialSection || consultationSection) window.location.hash = "whatsapp";
  }

  const normalizedQuery = query.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return catalog.groups;

    return catalog.groups
      .map((group) => ({
        ...group,
        endpoints: group.name.toLowerCase().includes(normalizedQuery) ? group.endpoints : group.endpoints.filter((endpoint) => endpointMatches(endpoint, normalizedQuery)),
      }))
      .filter((group) => group.endpoints.length > 0 || group.name.toLowerCase().includes(normalizedQuery));
  }, [catalog.groups, normalizedQuery]);

  const schemas = catalog.schemas.filter(s => s.name.toLowerCase().includes(normalizedQuery));
  const selectedEndpoint = useMemo(() => {
    if (selected.type !== "endpoint") return null;
    return catalog.groups.flatMap((group) => group.endpoints).find((endpoint) => endpoint.id === selected.id) ?? null;
  }, [catalog.groups, selected]);

  const selectedGroup = useMemo(() => {
    if (selected.type !== "tag") return null;
    return catalog.groups.find((group) => group.name === selected.name) ?? null;
  }, [catalog.groups, selected]);

  const selectedSchema = useMemo(() => {
    if (selected.type !== "schema") return null;
    return catalog.schemas.find((schema) => schema.name === selected.name) ?? null;
  }, [catalog.schemas, selected]);

  function toggleGroup(name: string) {
    setOpenGroups((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name]));
  }

  return (
    <section id="referencia" className={ui.workspace} onClick={event => {
      if ((event.target as Element).closest('a[href^="#"]')) setIndexOpen(false);
    }}>
      <header className={ui.heading}>
        <h1><BookOpen size={24} />Documentação interna</h1>
        <div className={ui.actions}>
          {activeProduct !== "consultas" && <a href={fileRoot + (files || "/whatsapp") + "/guide.md"} download><Download size={15}/>Guia MD</a>}
          <a href={fileRoot + files + "/openapi.json"} download><Download size={15}/>OpenAPI JSON</a>
        </div>
      </header>
      <div className={ui.frame}>
        <ApiDocsProductNavigation active={activeProduct} onWhatsApp={() => selectWhatsApp({ type: "overview" })} />
        <button type="button" className={ui.indexToggle} aria-controls="docs-index" aria-expanded={indexOpen} onClick={() => setIndexOpen(!indexOpen)}>
          <List size={16}/>{indexOpen ? "Voltar ao conteúdo" : "Buscar e navegar pelos tópicos"}<ChevronDown size={16}/>
        </button>
        <div className={ui.body} data-index-open={indexOpen}>
        <aside id="docs-index" key={activeProduct} aria-label="Navegação da documentação" className={ui.index}>
          {aiSection ? <AiDocsNavigation selected={aiSection} /> : null}
          {integrations && <IntegrationNavigation selected={hash}/>}
          {officialSection ? <OfficialDocsNavigation selected={hash} /> : null}
          {voiceSection ? <VoiceDocsNavigation selected={hash} /> : null}
          {consultationSection ? <IntelligenceDocsNavigation selected={hash} /> : null}
          {activeProduct === "whatsapp" && <>
          <label className={ui.search}><Search size={16}/>
            <input type="search" placeholder="Buscar rota ou schema" aria-label="Buscar na documentação WhatsApp" value={query} onChange={e=>setQuery(e.target.value)}/>
          </label>
          <button type="button" className={ui.indexRow} aria-current={selected.type==="overview"?"page":undefined} onClick={()=>{setQuery("");selectWhatsApp({type:"overview"})}}>
            <BookOpen size={16}/>Visão geral
          </button>
          <div className={ui.caption}>Endpoints <span>{filteredGroups.reduce((n,g)=>n+g.endpoints.length,0)}</span></div>
          {!filteredGroups.length && !schemas.length && <p role="status">Nenhuma rota ou schema encontrado.</p>}
          <nav aria-label="Endpoints WhatsApp" className="space-y-1">
            {filteredGroups.map((group) => {
              const isOpen = normalizedQuery ? true : openGroups.includes(group.name);
              return (
                <div key={group.name}>
                  <button
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${selected.type === "tag" && selected.name === group.name ? "bg-cyan-400/15 text-cyan-100" : "text-slate-300 hover:bg-white/[0.04] hover:text-white"}`}
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      if (!window.matchMedia("(max-width: 900px)").matches) selectWhatsApp({ type: "tag", name: group.name });
                      if (!normalizedQuery) toggleGroup(group.name);
                    }}
                  >
                    <ChevronDown className={`h-3.5 w-3.5 transition ${isOpen ? "rotate-0" : "-rotate-90"}`} />
                    <span className="min-w-0 flex-1 truncate">{group.name}</span>
                    <span className="font-mono text-[11px] text-slate-500">{group.endpoints.length}</span>
                  </button>
                  {isOpen ? (
                    <div className="ml-4 mt-1 space-y-1 border-l border-white/10 pl-2">
                      {group.endpoints.map((endpoint) => (
                        <button
                          key={endpoint.id} title={endpoint.summary + " · " + endpoint.path}
                          className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition ${selected.type === "endpoint" && selected.id === endpoint.id ? "bg-cyan-400/15 text-cyan-100" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}
                          type="button"
                          onClick={() => {
                            selectWhatsApp({ type: "endpoint", id: endpoint.id });
                            setSideTab("try");
                          }}
                        >
                          <MethodBadge method={endpoint.method} compact />
                          <span className="min-w-0 flex-1 truncate text-xs">{endpoint.summary}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>

          {schemas.length>0 && <button className={ui.indexRow} type="button" aria-expanded={schemasOpen||!!normalizedQuery} onClick={()=>setSchemasOpen(!schemasOpen)}>
            <Database size={16}/>Schemas ({schemas.length})<ChevronDown size={14}/>
          </button>}
          {(schemasOpen||!!normalizedQuery)&&schemas.map((schema) => (
                <button
                  key={schema.name}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${selected.type === "schema" && selected.name === schema.name ? "bg-violet-400/15 text-violet-100" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}
                  type="button"
                  onClick={() => selectWhatsApp({ type: "schema", name: schema.name })}
                >
                  <Database className="h-3.5 w-3.5" />
                  <span className="min-w-0 flex-1 truncate">{schema.name}</span>
                  <span className="font-mono text-[11px] text-slate-500">{schema.fields.length}</span>
                </button>
              ))}
          </>}
        </aside>
        <div ref={reader} id="doc-content" tabIndex={0} className={ui.reader}>
          {aiSection && <AiApiDocs section={aiSection}/>}
          {consultationSection && <IntelligenceDocs selected={hash}/>}
          {voiceSection && <VoiceApiDocs selected={hash}/>}
          {integrations && <IntegrationApiDocs selected={hash}/>}
          {officialSection && (hash==="oficial/arquivos"?<OfficialApiDocsDownloads/>:<OfficialApiDocs selected={hash}/>)}
          {activeProduct==="whatsapp" && <>
            {selected.type!=="overview" && <div className={ui.context}>
              <button type="button" onClick={()=>selectWhatsApp({type:"overview"})}><ArrowLeft size={16}/>Visão geral</button>
              {selectedEndpoint && <button type="button" aria-pressed={consoleOpen} onClick={()=>setConsoleOpen(!consoleOpen)}><Terminal size={16}/>{consoleOpen?"Voltar à referência":"Abrir console"}</button>}
            </div>}
            {selected.type==="overview" && <Overview catalog={catalog} open={id=>selectWhatsApp({type:"guide",id})}/>}
            {selected.type==="guide" && <Guide key={selected.id} id={selected.id} catalog={catalog}/>}
            {selectedGroup && <TagView group={selectedGroup} onSelectEndpoint={id=>selectWhatsApp({type:"endpoint",id})}/>}
            {selectedEndpoint && (consoleOpen ?
              <SidePanel key={selectedEndpoint.id} apiToken={apiToken} baseUrl={baseUrl} endpoint={selectedEndpoint}
                setApiToken={setApiToken} setBaseUrl={setBaseUrl} setSideTab={setSideTab} sideTab={sideTab}/> :
              <EndpointView endpoint={selectedEndpoint}/>)}
            {selectedSchema && <SchemaView schema={selectedSchema}/>}
          </>}
        </div>
        </div>
      </div>
    </section>
  );
}

function subscribeDocsHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const guides = [
  ["inicio","Primeiros passos","Listar instâncias e enviar uma mensagem",Play],
  ["acesso","Chaves e permissões","Níveis de acesso e erros de envio",ShieldCheck],
  ["webhooks","Webhooks","Eventos, assinaturas e validação",Webhook],
  ["qr","Pareamento por QR Code","Resolver pedidos de chave de acesso",KeyRound],
  ["mcp","Integração MCP","Configurar o servidor e as ferramentas",Cpu],
] as const;
type GuideId = typeof guides[number][0];
function Overview({catalog,open}:{catalog:ApiDocsCatalog;open:(id:GuideId)=>void}) {
  const stats=catalog.stats;
  return <>
    <h2>API WhatsApp</h2>
    <p className={ui.lead}>Conecte números por QR Code e use o identificador público da instância em cada chamada. Para WhatsApp Business, Instagram e Facebook, consulte a <a href="#oficial">API oficial Meta</a>.</p>
    <div className={ui.base}><span>URL base</span><code>{catalog.baseUrl}</code><CopyButton value={catalog.baseUrl} label="Copiar"/></div>
    <dl className={ui.stats}>
      {[[stats.endpoints,"Endpoints"],[stats.groups,"Grupos"],[stats.schemas,"Schemas"],[catalog.webhookEvents.length,"Eventos"]].map(([count,title])=>
        <div key={title}><dt>{title}</dt><dd>{count}</dd></div>)}
    </dl>
    <h3 className={ui.guideHeading}>Guias de integração</h3>
    <div className={ui.guides}>{guides.map(([id,title,detail,Icon])=>
      <button key={id} type="button" onClick={()=>open(id)}>
        <span><Icon size={17}/></span><strong>{title}</strong><small>{detail}</small><ChevronRight size={16}/>
      </button>)}</div>
    <p className={ui.note}>{stats.nativeEndpoints} rotas nativas e {stats.advancedEndpoints} avançadas. Selecione um endpoint no índice para consultar parâmetros e abrir o console de testes.</p>
  </>;
}

function Guide({catalog,id}:{catalog:ApiDocsCatalog;id:GuideId}) {
  const [stepIndex,setStepIndex]=useState(0);
  const current=catalog.gettingStarted[stepIndex];
  if(id==="qr")return (
      <section className="rounded-lg border border-amber-300/20 bg-amber-300/10 p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-amber-200" />
          <h3 className="text-lg font-black text-white">QR lido, mas WhatsApp pediu chave de acesso</h3>
        </div>
        <p className="mt-3 text-sm leading-7 text-amber-50/85">
          Algumas contas exigem uma verificação extra por passkey depois da leitura do QR inicial. Isso não é erro de
          token, webhook ou renderização do QR. O integrador deve detectar esse estado e mostrar uma mensagem amigavel
          no próprio painel.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <CodeBlock code={`const attempt = response.connectionDiagnostics?.latestAttempt;\n\nconst passkeyBlocked =\n  attempt?.finalStatus === "passkey_blocked" ||\n  response.lastDisconnectReason\n    ?.toLowerCase()\n    .includes("passkey pairing not supported");`} />
          <CodeBlock code={`{\n  "lastDisconnectReason": "Passkey pairing not supported",\n  "connectionDiagnostics": {\n    "latestAttempt": {\n      "finalStatus": "passkey_blocked",\n      "scanDetected": true\n    }\n  }\n}`} />
        </div>
        <p className="mt-4 text-sm leading-7 text-slate-300">
          Mensagem recomendada: <InlineCode>Esta conta pediu uma verificação extra por chave de acesso. Esse tipo de verificação ainda não pode ser concluído diretamente pelo QR Code do painel.</InlineCode>
        </p>
      </section>
  );
  if(id==="inicio")return <>
    <h2>Primeiros passos</h2>
    <p className={ui.lead}>Use a chave do projeto no cabeçalho Authorization ou x-connectyhub-api-key. O instanceId identifica o número autorizado.</p>
    <div className={ui.steps}>
      {catalog.gettingStarted.map((step,i)=><button type="button" key={step.title} aria-pressed={stepIndex===i} onClick={()=>setStepIndex(i)}>{i+1}. {step.title}</button>)}
    </div>
    {current&&<><p className={ui.lead}>{current.description}</p>
      <h3 className={ui.guideHeading}>Requisição</h3><CodeBlock code={current.curl}/>
      <h3 className={ui.guideHeading}>Resposta</h3><CodeBlock code={current.response}/></>}
  </>;
  return <div className="space-y-4">
      <WhatsappApiUpdates id={id}/>
      {id==="webhooks"&&
      <section className="rounded-lg border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-cyan-300" />
          <h3 className="text-lg font-black text-white">Eventos de webhook</h3>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {catalog.webhookEvents.map((event) => (
            <span key={event} className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 font-mono text-[11px] text-cyan-100">
              {event}
            </span>
          ))}
        </div>
      </section>}
    </div>;
}

const standardWebhookVerify = `import { createHmac, timingSafeEqual } from "node:crypto";

// secret = token do webhook exibido no painel (whsec_...)
export function verificarWebhook(headers, rawBody, secret) {
  const id = headers["webhook-id"];
  const timestamp = headers["webhook-timestamp"];
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  const expected = createHmac("sha256", key)
    .update(\`\${id}.\${timestamp}.\${rawBody}\`)
    .digest("base64");
  return headers["webhook-signature"].split(" ").some((part) => {
    const [, signature = ""] = part.split(",");
    const a = Buffer.from(signature), b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}`;

const mcpConfig = `{
  "mcpServers": {
    "connectyhub": {
      "type": "http",
      "url": "https://www.connectyhub.com.br/api/mcp",
      "headers": { "Authorization": "Bearer SUA_CHAVE_DA_API" }
    }
  }
}`;

/** What changed in the WhatsApp API (Orkesio, 15/12/2026): signing, event names, key levels, MCP and send errors. */
function WhatsappApiUpdates({id}:{id:GuideId}) {
  return (
    <section className="grid gap-4">
      {id==="webhooks" && <div className="rounded-lg border border-cyan-300/20 bg-cyan-300/[0.06] p-5">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-cyan-300" />
          <h3 className="text-lg font-black text-white">Webhooks assinados (Standard Webhooks)</h3>
        </div>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          Cada entrega traz <InlineCode>webhook-id</InlineCode>, <InlineCode>webhook-timestamp</InlineCode> e{" "}
          <InlineCode>webhook-signature</InlineCode> (<InlineCode>v1,&lt;base64&gt;</InlineCode>): HMAC-SHA256 de{" "}
          <InlineCode>id.timestamp.corpo</InlineCode> com a chave do token do webhook (a parte depois de{" "}
          <InlineCode>whsec_</InlineCode>, em base64). O <InlineCode>webhook-id</InlineCode> se repete nas novas
          tentativas: use-o para ignorar entregas duplicadas. O cabeçalho antigo <InlineCode>x-connectyhub-signature</InlineCode>{" "}
          continua sendo enviado.
        </p>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          O corpo ganhou o campo <InlineCode>type</InlineCode> ao lado do <InlineCode>event</InlineCode> antigo:{" "}
          <InlineCode>message.received</InlineCode>, <InlineCode>message.sent</InlineCode>, <InlineCode>message.status</InlineCode>,{" "}
          <InlineCode>inbox.status</InlineCode>, <InlineCode>call.log</InlineCode>, <InlineCode>chat.update</InlineCode>,{" "}
          <InlineCode>contact.update</InlineCode>, <InlineCode>group.update</InlineCode>, <InlineCode>label.update</InlineCode>,{" "}
          <InlineCode>presence.update</InlineCode>, <InlineCode>history.sync</InlineCode> e <InlineCode>campaign.update</InlineCode>.
        </p>
        <div className="mt-4"><CodeBlock code={standardWebhookVerify} /></div>
      </div>}

      {id==="acesso" && <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-slate-950/70 p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-amber-200" />
            <h3 className="text-lg font-black text-white">Níveis de chave</h3>
          </div>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
            <li><b className="text-white">Leitura:</b> consulta números e webhooks.</li>
            <li><b className="text-white">Envio:</b> leitura e envio de mensagens.</li>
            <li><b className="text-white">Gestão:</b> envio, criar e editar números e webhooks.</li>
            <li><b className="text-white">Completa:</b> tudo, inclusive as rotas avançadas do WhatsApp (<InlineCode>/provider/*</InlineCode>).</li>
          </ul>
          <p className="mt-3 text-sm leading-6 text-slate-400">Escolha o nível ao gerar a chave no painel. Uma rota fora do nível responde 403.</p>
        </div>

        <div className="rounded-lg border border-white/10 bg-slate-950/70 p-5">
          <div className="flex items-center gap-2">
            <XCircle className="h-4 w-4 text-rose-300" />
            <h3 className="text-lg font-black text-white">Envios recusados</h3>
          </div>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
            <li><InlineCode>422 not_on_whatsapp</InlineCode>: o número de um contato novo não tem WhatsApp. Nada foi enviado.</li>
            <li><InlineCode>409 new_chat_restricted</InlineCode>: o WhatsApp restringiu o número para conversas novas. Contatos que já conversaram continuam recebendo.</li>
            <li><InlineCode>403 send_route_not_allowed</InlineCode>: envio pelas rotas avançadas; use <InlineCode>POST /instances/{"{id}"}/messages</InlineCode>.</li>
          </ul>
          <p className="mt-3 text-sm leading-6 text-slate-400">Os três vêm com <InlineCode>retryable: false</InlineCode>: não repita o envio.</p>
        </div>
      </div>}

      {id==="mcp" && <div className="rounded-lg border border-violet-300/20 bg-violet-300/[0.06] p-5">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-violet-200" />
          <h3 className="text-lg font-black text-white">Usar com IA (MCP)</h3>
        </div>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          Claude, Cursor e outras IAs compatíveis com MCP acessam os seus números pelo endereço{" "}
          <InlineCode>https://www.connectyhub.com.br/api/mcp</InlineCode>, com a mesma chave da API. Ferramentas:{" "}
          <InlineCode>list_instances</InlineCode>, <InlineCode>list_chats</InlineCode>, <InlineCode>list_messages</InlineCode>,{" "}
          <InlineCode>list_contacts</InlineCode>, <InlineCode>list_products</InlineCode>, <InlineCode>check_number_limits</InlineCode> e{" "}
          <InlineCode>send_text</InlineCode>. A IA só vê as ferramentas que o nível da chave permite. Guia para IAs:{" "}
          <a className="text-cyan-300 underline" href="/admin/documentacao/whatsapp/guide.md">/admin/documentacao/whatsapp/guide.md</a>.
        </p>
        <div className="mt-4"><CodeBlock code={mcpConfig} /></div>
      </div>}
    </section>
  );
}

function TagView({ group, onSelectEndpoint }: { group: ApiDocGroup; onSelectEndpoint: (id: string) => void }) {
  return (
    <div>
      <header className="mb-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-200">
          TAG
        </div>
        <h2 className="mt-4 text-3xl font-black tracking-tight text-white">{group.name}</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-400">{group.description}</p>
      </header>

      <div className="grid gap-3">
        {group.endpoints.map((endpoint) => (
          <button
            key={endpoint.id}
            className="rounded-lg border border-white/10 bg-slate-950/70 p-4 text-left transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.04]"
            type="button"
            onClick={() => onSelectEndpoint(endpoint.id)}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <MethodBadge method={endpoint.method} />
              <div className="min-w-0 flex-1">
                <div className="break-all font-mono text-sm text-cyan-100">{endpoint.path}</div>
                <h3 className="mt-2 text-base font-bold text-white">{endpoint.summary}</h3>
                <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-400">{cleanDescription(endpoint.description)}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function EndpointView({ endpoint }: { endpoint: ApiDocEndpoint }) {
  return (
    <article>
      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <MethodBadge method={endpoint.method} />
          <code className="break-all font-mono text-lg font-bold text-white sm:text-xl">{endpoint.path}</code>
        </div>
        <h2 className="mt-5 text-3xl font-black tracking-tight text-white">{endpoint.summary}</h2>
        {endpoint.path.startsWith("/provider/") ? (
          <div className="mt-4 rounded-lg border border-cyan-300/20 bg-cyan-300/10 p-4 text-sm leading-6 text-cyan-50">
            Esta é uma rota avançada da ConnectyHub. Use sua chave ConnectyHub e informe o instanceId público. Em métodos
            com body, os campos da operação ficam dentro de <InlineCode>payload</InlineCode>.
          </div>
        ) : null}
        <MarkdownText text={endpoint.description} />
      </header>

      <div className="space-y-8">
        <FieldSection title="Parametros" fields={endpoint.parameters} empty="Este endpoint nao exige parametros adicionais." />
        <FieldSection title="Body" fields={endpoint.bodyFields} empty="Este endpoint nao exige corpo JSON." />
        {endpoint.payloadFields.length ? (
          <FieldSection title="Payload" fields={endpoint.payloadFields} empty="Sem campos de payload documentados." />
        ) : null}

        {endpoint.requestExample ? (
          <section>
            <h3 className="mb-3 text-xl font-black text-white">Exemplo de requisicao</h3>
            <CodeBlock code={endpoint.requestExample} />
          </section>
        ) : null}

        <section>
          <h3 className="mb-3 text-xl font-black text-white">Responses</h3>
          <div className="space-y-3">
            {endpoint.responses.map((response) => (
              <div key={`${endpoint.id}-${response.status}`} className="flex items-center gap-3 rounded-lg border border-white/10 bg-slate-950/70 p-4">
                <StatusBadge status={response.status} />
                <span className="text-sm font-semibold text-slate-200">{response.description}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}

function SchemaView({ schema }: { schema: ApiDocSchema }) {
  return (
    <article>
      <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-violet-100">
        Schema
      </div>
      <h2 className="mt-4 text-3xl font-black tracking-tight text-white">{schema.name}</h2>
      {schema.description ? <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-400">{schema.description}</p> : null}
      <div className="mt-8">
        <FieldSection title="Campos" fields={schema.fields} empty="Schema sem campos documentados." />
      </div>
    </article>
  );
}

function SidePanel({
  apiToken,
  baseUrl,
  endpoint,
  setApiToken,
  setBaseUrl,
  setSideTab,
  sideTab,
}: {
  apiToken: string;
  baseUrl: string;
  endpoint: ApiDocEndpoint;
  setApiToken: (value: string) => void;
  setBaseUrl: (value: string) => void;
  sideTab: SideTab;
  setSideTab: (tab: SideTab) => void;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white">
      <div className="flex border-b border-white/10">
        <button
          className={`flex h-12 flex-1 items-center justify-center gap-2 text-sm font-bold transition ${sideTab === "try" ? "border-b-2 border-cyan-300 text-cyan-100" : "text-slate-500 hover:text-white"}`}
          type="button"
          onClick={() => setSideTab("try")}
        >
          <Play className="h-4 w-4" />
          Testar requisição
        </button>
        <button
          className={`flex h-12 flex-1 items-center justify-center gap-2 text-sm font-bold transition ${sideTab === "code" ? "border-b-2 border-cyan-300 text-cyan-100" : "text-slate-500 hover:text-white"}`}
          type="button"
          onClick={() => setSideTab("code")}
        >
          <Code2 className="h-4 w-4" />
          Código
        </button>
      </div>
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <MethodBadge method={endpoint.method} />
          <code className="min-w-0 flex-1 truncate text-right font-mono text-xs text-slate-400">{endpoint.path}</code>
        </div>

        {sideTab === "try" ? (
          <TryItConsole
            apiToken={apiToken}
            baseUrl={baseUrl}
            endpoint={endpoint}
            key={endpoint.id}
            setApiToken={setApiToken}
            setBaseUrl={setBaseUrl}
          />
        ) : (
          <>
            <CodeBlock code={endpoint.curlExample} />
            <CopyButton value={endpoint.curlExample} label="Copiar código" />
            <CodeBlock code={buildFetchExample(endpoint, baseUrl)} />
            <CopyButton value={buildFetchExample(endpoint, baseUrl)} label="Copiar fetch" />
          </>
        )}
      </div>
    </div>
  );
}

function TryItConsole({
  apiToken,
  baseUrl,
  endpoint,
  setApiToken,
  setBaseUrl,
}: {
  apiToken: string;
  baseUrl: string;
  endpoint: ApiDocEndpoint;
  setApiToken: (value: string) => void;
  setBaseUrl: (value: string) => void;
}) {
  const [bodyText, setBodyText] = useState(() => endpoint.requestExample ?? "");
  const [confirmAction, setConfirmAction] = useState(false);
  const [history, setHistory] = useState<TryHistoryItem[]>([]);
  const [parameterValues, setParameterValues] = useState<Record<string, string>>(() => createDefaultParameterValues(endpoint));
  const [result, setResult] = useState<TryResult | null>(null);
  const [running, setRunning] = useState(false);
  const [showToken, setShowToken] = useState(false);

  const pathParameters = endpoint.parameters.filter((field) => parameterKind(field) === "path");
  const queryParameters = endpoint.parameters.filter((field) => parameterKind(field) === "query");
  const headerParameters = endpoint.parameters.filter((field) => parameterKind(field) === "header" && !isBuiltInHeader(field));
  const requestUrl = useMemo(
    () => buildRequestUrl(endpoint, baseUrl, parameterValues),
    [baseUrl, endpoint, parameterValues],
  );
  const requiresConfirmation = endpointRequiresConfirmation(endpoint);
  const canSend = !running && (!requiresConfirmation || confirmAction);

  function updateParameterValue(name: string, value: string) {
    setParameterValues((current) => ({ ...current, [name]: value }));
  }

  async function sendRequest() {
    const token = apiToken.trim();
    if (!token) {
      setResult(createClientError("Informe uma chave ConnectyHub antes de enviar.", requestUrl.url));
      return;
    }

    if (!requestUrl.ok) {
      setResult(createClientError(requestUrl.error, requestUrl.url));
      return;
    }

    const parsedBody = parseRequestBody(endpoint, bodyText);
    if (!parsedBody.ok) {
      setResult(createClientError(parsedBody.error, requestUrl.url));
      return;
    }

    const headers = new Headers();
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${token}`);

    for (const parameter of headerParameters) {
      const value = parameterValues[parameter.name]?.trim();
      if (value) headers.set(parameterLabel(parameter), value);
    }

    const fetchOptions: RequestInit = {
      method: endpoint.method,
      headers,
    };

    if (parsedBody.body) {
      headers.set("Content-Type", "application/json");
      fetchOptions.body = parsedBody.body;
    }

    setRunning(true);
    const startedAt = performance.now();

    try {
      const response = await fetch(requestUrl.url, fetchOptions);
      const durationMs = Math.round(performance.now() - startedAt);
      const rawBody = await response.text();
      const nextResult: TryResult = {
        at: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        body: formatResponseBody(rawBody),
        durationMs,
        headers: headersToRecord(response.headers),
        ok: response.ok,
        status: response.status,
        statusText: response.statusText || (response.ok ? "OK" : "Erro"),
        url: requestUrl.url,
      };
      setResult(nextResult);
      setHistory((current) => [historyItemFromResult(endpoint, nextResult), ...current].slice(0, 5));
    } catch (error) {
      const durationMs = Math.round(performance.now() - startedAt);
      const nextResult: TryResult = {
        at: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        body: "",
        durationMs,
        error: error instanceof Error ? error.message : "Falha inesperada ao chamar a API.",
        headers: {},
        ok: false,
        status: null,
        statusText: "Falha local",
        url: requestUrl.url,
      };
      setResult(nextResult);
      setHistory((current) => [historyItemFromResult(endpoint, nextResult), ...current].slice(0, 5));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-cyan-300/20 bg-cyan-300/10 p-3 text-xs leading-5 text-cyan-50">
        Este console executa chamadas reais na API ConnectyHub. Use uma chave do painel do cliente e confira o ambiente antes de enviar.
      </div>

      <EditableInput label="Base URL" value={baseUrl} onChange={setBaseUrl} />

      <label className="block">
        <span className="mb-2 block text-xs font-bold text-slate-300">Token ConnectyHub</span>
        <div className="flex overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]">
          <input
            className="h-10 min-w-0 flex-1 bg-transparent px-3 font-mono text-xs text-slate-200 outline-none placeholder:text-slate-600"
            placeholder="ch_live_SEU_TOKEN"
            type={showToken ? "text" : "password"}
            value={apiToken}
            onChange={(event) => setApiToken(event.target.value)}
          />
          <button
            className="flex h-10 w-11 items-center justify-center border-l border-white/10 text-slate-400 transition hover:text-white"
            title={showToken ? "Ocultar token" : "Mostrar token"}
            type="button"
            onClick={() => setShowToken((current) => !current)}
          >
            {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </label>

      <ReadOnlyUrl value={requestUrl.url} />

      {pathParameters.length ? (
        <ParameterSection fields={pathParameters} title="Path" values={parameterValues} onChange={updateParameterValue} />
      ) : null}
      {queryParameters.length ? (
        <ParameterSection fields={queryParameters} title="Query" values={parameterValues} onChange={updateParameterValue} />
      ) : null}
      {headerParameters.length ? (
        <ParameterSection fields={headerParameters} title="Headers" values={parameterValues} onChange={updateParameterValue} />
      ) : null}

      {endpoint.requestExample ? (
        <label className="block">
          <span className="mb-2 block text-xs font-bold text-slate-300">Body JSON</span>
          <textarea
            className="min-h-48 w-full resize-y rounded-lg border border-white/10 bg-slate-50 p-3 font-mono text-xs leading-5 text-slate-100 outline-none transition placeholder:text-slate-700 focus:border-cyan-300/40"
            spellCheck={false}
            value={bodyText}
            onChange={(event) => setBodyText(event.target.value)}
          />
        </label>
      ) : (
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-500">
          Este endpoint nao exige corpo JSON.
        </div>
      )}

      {requiresConfirmation ? (
        <label className="flex items-start gap-3 rounded-lg border border-amber-300/25 bg-amber-300/10 p-3 text-xs leading-5 text-amber-50">
          <input
            className="mt-1 h-4 w-4 accent-amber-300"
            checked={confirmAction}
            type="checkbox"
            onChange={(event) => setConfirmAction(event.target.checked)}
          />
          <span>Entendo que esta chamada pode criar, alterar, enviar, resetar ou excluir dados reais.</span>
        </label>
      ) : null}

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-black text-black transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          disabled={!canSend}
          type="button"
          onClick={sendRequest}
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {running ? "Enviando" : "Enviar requisicao"}
        </button>
        <button
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 text-slate-300 transition hover:border-cyan-300/35 hover:text-white"
          title="Restaurar exemplo"
          type="button"
          onClick={() => {
            setBodyText(endpoint.requestExample ?? "");
            setParameterValues(createDefaultParameterValues(endpoint));
            setConfirmAction(false);
          }}
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      <ResponsePanel result={result} />

      {history.length ? (
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-300">
            <History className="h-3.5 w-3.5" />
            Ultimas chamadas
          </div>
          <div className="space-y-2">
            {history.map((item) => (
              <div key={item.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-2 text-[11px] text-slate-400">
                <span className={item.ok ? "text-emerald-200" : "text-rose-200"}>{item.status}</span>
                <span className="truncate">{item.path}</span>
                <span className="font-mono">{item.durationMs}ms</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ParameterSection({
  fields,
  onChange,
  title,
  values,
}: {
  fields: ApiDocField[];
  onChange: (name: string, value: string) => void;
  title: string;
  values: Record<string, string>;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold text-slate-300">{title}</p>
      <div className="space-y-2">
        {fields.map((field) => (
          <label key={`${title}-${field.name}`} className="block rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <span className="mb-2 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-slate-200">{parameterLabel(field)}</span>
              {field.required ? <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-100">required</span> : null}
            </span>
            <input
              className="h-9 w-full rounded-md border border-white/10 bg-slate-50 px-2 font-mono text-xs text-slate-100 outline-none transition placeholder:text-slate-700 focus:border-cyan-300/40"
              placeholder={field.example ?? defaultValueForField(field)}
              value={values[field.name] ?? ""}
              onChange={(event) => onChange(field.name, event.target.value)}
            />
            {field.description ? <span className="mt-2 block text-[11px] leading-4 text-slate-500">{field.description}</span> : null}
          </label>
        ))}
      </div>
    </div>
  );
}

function ResponsePanel({ result }: { result: TryResult | null }) {
  if (!result) {
    return (
      <div className="rounded-lg border border-white/10 bg-slate-50 p-5 text-center">
        <Play className="mx-auto h-5 w-5 text-slate-600" />
        <p className="mt-3 text-sm font-bold text-slate-300">No response yet</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">Envie uma requisicao para ver status, tempo e retorno da API.</p>
      </div>
    );
  }

  const status = result.status ? String(result.status) : "local";

  return (
    <div className="rounded-lg border border-white/10 bg-slate-50">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 p-3">
        {result.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <XCircle className="h-4 w-4 text-rose-300" />}
        <StatusBadge status={status} />
        <span className="text-xs font-semibold text-slate-300">{result.statusText}</span>
        <span className="ml-auto font-mono text-[11px] text-slate-500">{result.durationMs}ms</span>
      </div>
      {result.error ? (
        <div className="border-b border-rose-300/15 bg-rose-300/10 p-3 text-xs leading-5 text-rose-100">{result.error}</div>
      ) : null}
      <div className="space-y-3 p-3">
        <div>
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">URL</p>
          <code className="block break-all rounded-md bg-white/[0.04] p-2 font-mono text-[11px] text-slate-300">{result.url}</code>
        </div>
        <div>
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Response</p>
          <CodeBlock code={result.body || "{}"} />
        </div>
        {Object.keys(result.headers).length ? (
          <div className="rounded-md border border-white/10 bg-white/[0.03] p-3">
            <div className="text-xs font-bold text-slate-300">Headers</div>
            <CodeBlock code={JSON.stringify(result.headers, null, 2)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function EditableInput({ label, onChange, value }: { label: string; onChange: (value: string) => void; value: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold text-slate-300">{label}</span>
      <input
        className="h-10 w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 font-mono text-xs text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-cyan-300/40"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ReadOnlyUrl({ value }: { value: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold text-slate-300">Request URL</span>
      <input
        className="h-10 w-full rounded-lg border border-white/10 bg-slate-50 px-3 font-mono text-xs text-slate-400 outline-none"
        readOnly
        value={value}
      />
    </label>
  );
}

function FieldSection({ empty, fields, title }: { empty: string; fields: ApiDocField[]; title: string }) {
  return (
    <section>
      <h3 className="mb-3 text-xl font-black text-white">{title}</h3>
      {fields.length ? (
        <div className="overflow-hidden rounded-lg border border-white/10">
          {fields.map((field) => (
            <div key={`${title}-${field.name}`} className="grid gap-2 border-b border-white/10 bg-slate-950/70 p-4 last:border-b-0 md:grid-cols-[220px_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="break-all font-mono text-sm font-bold text-white">{field.name}</code>
                  <span className="font-mono text-[11px] text-slate-500">{field.type}</span>
                  {field.required ? <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-100">required</span> : null}
                </div>
              </div>
              <div className="min-w-0 text-sm leading-6 text-slate-400">
                {field.description ? <p>{field.description}</p> : <p className="text-slate-600">Sem descricao.</p>}
                {field.enumValues?.length ? (
                  <p className="mt-1 font-mono text-[11px] text-cyan-100">Valores: {field.enumValues.join(", ")}</p>
                ) : null}
                {field.example ? <p className="mt-1 font-mono text-[11px] text-slate-500">Example: {field.example}</p> : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-500">{empty}</p>
      )}
    </section>
  );
}

function MarkdownText({ text }: { text: string }) {
  const blocks = cleanDescription(text).split(/\n{2,}/).filter(Boolean);
  if (!blocks.length) return null;

  return (
    <div className="mt-5 space-y-4 text-sm leading-7 text-slate-400">
      {blocks.map((block, index) => {
        const trimmed = block.trim();
        if (trimmed.startsWith("## ")) {
          return <h3 key={index} className="pt-2 text-lg font-black text-white">{trimmed.replace(/^##\s+/, "")}</h3>;
        }
        const lines = trimmed.split("\n").map((line) => line.trim()).filter(Boolean);
        if (lines.every((line) => line.startsWith("- "))) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line) => <li key={line}><InlineMarkdown text={line.replace(/^- /, "")} /></li>)}
            </ul>
          );
        }
        if (lines.every((line) => /^\d+\.\s+/.test(line))) {
          return (
            <ol key={index} className="list-decimal space-y-1 pl-5">
              {lines.map((line) => <li key={line}><InlineMarkdown text={line.replace(/^\d+\.\s+/, "")} /></li>)}
            </ol>
          );
        }
        return <p key={index}><InlineMarkdown text={trimmed} /></p>;
      })}
    </div>
  );
}

function InlineMarkdown({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/g).map((part, index) => {
        if (part.startsWith("`") && part.endsWith("`")) {
          return <InlineCode key={`${part}-${index}`}>{part.slice(1, -1)}</InlineCode>;
        }
        return <span key={`${part}-${index}`}>{part}</span>;
      })}
    </>
  );
}

function InlineCode({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-cyan-300/10 px-1.5 py-0.5 font-mono text-[0.9em] text-cyan-100">{children}</code>;
}

function MethodBadge({ compact, method }: { compact?: boolean; method: ApiDocEndpoint["method"] }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-md border font-mono font-black ${compact ? "min-w-10 px-1.5 py-0.5 text-[11px]" : "px-3 py-1.5 text-xs"} ${methodTone(method)}`}>
      {method}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const statusNumber = Number(status);
  const tone = statusNumber < 300
    ? "bg-emerald-400 text-black"
    : statusNumber < 500
      ? "bg-orange-400 text-black"
      : "bg-rose-500 text-white";

  return <span className={`rounded-md px-3 py-1 font-mono text-xs font-black ${tone}`}>{status}</span>;
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="max-h-[520px] overflow-auto rounded-lg border border-white/10 bg-slate-50 p-4 text-[12px] leading-6 text-slate-200">
      <code>{code}</code>
    </pre>
  );
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard?.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <button
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-black text-black transition hover:bg-emerald-300"
      type="button"
      onClick={handleCopy}
    >
      {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "Copiado" : label}
    </button>
  );
}

function buildFetchExample(endpoint: ApiDocEndpoint, baseUrl: string) {
  const url = `${baseUrl}${replaceExamplePathParams(endpoint.path)}`;
  const body = endpoint.requestExample
    ? `,\n  body: JSON.stringify(${endpoint.requestExample.replace(/\n/g, "\n  ")})`
    : "";

  return `const response = await fetch("${url}", {\n  method: "${endpoint.method}",\n  headers: {\n    "Authorization": "Bearer ch_live_SEU_TOKEN",\n    "Accept": "application/json"${endpoint.requestExample ? ',\n    "Content-Type": "application/json"' : ""}\n  }${body}\n});\n\nconst data = await response.json();`;
}

function buildRequestUrl(endpoint: ApiDocEndpoint, baseUrl: string, parameterValues: Record<string, string>): RequestUrlResult {
  const missing: string[] = [];
  const resolvedPath = endpoint.path.replace(/\{([^}]+)\}/g, (_, rawName: string) => {
    const key = `path:${rawName}`;
    const value = parameterValues[key]?.trim();
    if (!value) {
      missing.push(rawName);
      return `{${rawName}}`;
    }
    return rawName === "path" ? value.replace(/^\/+/, "") : encodeURIComponent(value);
  });

  let requestUrl: URL;
  try {
    const origin = typeof window === "undefined" ? "https://www.connectyhub.com.br" : window.location.origin;
    const normalizedBase = new URL(normalizeBaseUrl(baseUrl), origin).toString().replace(/\/+$/, "");
    requestUrl = new URL(`${normalizedBase}${resolvedPath.startsWith("/") ? "" : "/"}${resolvedPath}`);
  } catch {
    return { error: "Base URL invalida.", ok: false, url: `${baseUrl}${resolvedPath}` };
  }

  for (const field of endpoint.parameters.filter((parameter) => parameterKind(parameter) === "query")) {
    const name = parameterLabel(field);
    const value = parameterValues[field.name]?.trim();
    if (field.required && !value) missing.push(name);
    if (value) requestUrl.searchParams.set(name, value);
  }

  if (missing.length) {
    return {
      error: `Preencha os parametros obrigatorios: ${Array.from(new Set(missing)).join(", ")}.`,
      ok: false,
      url: requestUrl.toString(),
    };
  }

  return { ok: true, url: requestUrl.toString() };
}

function createClientError(error: string, url: string): TryResult {
  return {
    at: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    body: "",
    durationMs: 0,
    error,
    headers: {},
    ok: false,
    status: null,
    statusText: "Validacao",
    url,
  };
}

function createDefaultParameterValues(endpoint: ApiDocEndpoint) {
  const values: Record<string, string> = {};

  for (const field of endpoint.parameters) {
    const kind = parameterKind(field);
    if (kind === "path" || field.required || field.name === "header:Idempotency-Key") {
      values[field.name] = field.example ?? defaultValueForField(field);
    }
  }

  return values;
}

function defaultValueForField(field: ApiDocField) {
  const name = parameterLabel(field).toLowerCase();
  const fieldName = field.name.toLowerCase();

  if (field.example) return field.example;
  if (field.enumValues?.length) return field.enumValues[0];
  if (fieldName === "path:path" || name === "path") return "chat/details";
  if (name.includes("instanceid")) return "ea36f5db-c8dd-48ca-9e28-73ca3f015d78";
  if (name.includes("webhookid")) return "whk_7d6a2cb2";
  if (name.includes("deliveryid")) return "del_2ff7b1";
  if (name.includes("idempotency")) return "pedido-123";
  if (name.includes("limit")) return "50";
  if (name.includes("offset")) return "0";
  if (name.includes("number")) return "5511999999999";
  if (field.type.includes("boolean")) return "true";
  if (field.type.includes("integer") || field.type.includes("number")) return "1";
  return "";
}

function endpointRequiresConfirmation(endpoint: ApiDocEndpoint) {
  if (endpoint.method === "GET") return false;
  if (endpoint.method === "DELETE" || endpoint.method === "PATCH" || endpoint.method === "PUT") return true;

  const summary = endpoint.summary.toLowerCase();
  const readPrefixes = ["buscar", "listar", "obter", "consultar", "detalhar", "detalhes", "verificar"];
  if (readPrefixes.some((prefix) => summary.startsWith(prefix))) return false;

  return true;
}

function formatResponseBody(rawBody: string) {
  if (!rawBody.trim()) return "{}";

  try {
    return JSON.stringify(JSON.parse(rawBody), null, 2);
  } catch {
    return rawBody;
  }
}

function headersToRecord(headers: Headers) {
  const record: Record<string, string> = {};
  headers.forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

function historyItemFromResult(endpoint: ApiDocEndpoint, result: TryResult): TryHistoryItem {
  return {
    at: result.at,
    durationMs: result.durationMs,
    id: `${endpoint.id}-${result.at}-${result.durationMs}`,
    ok: result.ok,
    path: endpoint.path,
    status: result.status ? String(result.status) : result.statusText,
  };
}

function isBuiltInHeader(field: ApiDocField) {
  const label = parameterLabel(field).toLowerCase();
  return label === "authorization" || label === "content-type" || label === "accept";
}

function normalizeBaseUrl(value: string) {
  const trimmed = value.trim() || "https://www.connectyhub.com.br/api/v1";
  if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function parameterKind(field: ApiDocField) {
  const separatorIndex = field.name.indexOf(":");
  return separatorIndex === -1 ? "body" : field.name.slice(0, separatorIndex);
}

function parameterLabel(field: ApiDocField) {
  const separatorIndex = field.name.indexOf(":");
  return separatorIndex === -1 ? field.name : field.name.slice(separatorIndex + 1);
}

function parseRequestBody(endpoint: ApiDocEndpoint, bodyText: string): ParsedBodyResult {
  if (endpoint.method === "GET" || !bodyText.trim()) return { body: null, ok: true };

  try {
    JSON.parse(bodyText);
    return { body: bodyText.trim(), ok: true };
  } catch {
    return { error: "O body precisa ser um JSON valido antes de enviar.", ok: false };
  }
}

function replaceExamplePathParams(path: string) {
  return path
    .replace("{instanceId}", "ea36f5db-c8dd-48ca-9e28-73ca3f015d78")
    .replace("{webhookId}", "whk_7d6a2cb2")
    .replace("{deliveryId}", "del_2ff7b1")
    .replace("{path}", "chat/details");
}

function endpointMatches(endpoint: ApiDocEndpoint, query: string) {
  return [
    endpoint.tag,
    endpoint.method,
    endpoint.path,
    endpoint.summary,
    endpoint.description,
    ...endpoint.parameters.map((field) => field.name),
    ...endpoint.bodyFields.map((field) => field.name),
    ...endpoint.payloadFields.map((field) => field.name),
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

function cleanDescription(text: string) {
  return text.replace(/\*\*/g, "").replace(/\s{3,}/g, " ").trim();
}

function methodTone(method: ApiDocEndpoint["method"]) {
  if (method === "GET") return "border-emerald-300/25 bg-emerald-300/15 text-emerald-100";
  if (method === "POST") return "border-cyan-300/25 bg-cyan-300/15 text-cyan-100";
  if (method === "DELETE") return "border-rose-300/25 bg-rose-300/15 text-rose-100";
  if (method === "PATCH") return "border-violet-300/25 bg-violet-300/15 text-violet-100";
  return "border-amber-300/25 bg-amber-300/15 text-amber-100";
}
