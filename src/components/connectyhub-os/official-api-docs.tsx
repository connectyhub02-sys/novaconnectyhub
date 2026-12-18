import { Check, Clipboard, Download, ExternalLink } from "lucide-react";
import { extendedKeys, extendedMeta, extendedNotes } from "@/lib/meta/expanded-contract";
import { useState } from "react";
import { MetaLogo } from "@/components/brand/meta-logo";
import { FacebookBrandIcon, InstagramBrandIcon, MessengerBrandIcon, WhatsAppBrandIcon } from "@/components/marketing/brand-icons";
import {
  capabilitiesExample, mcpExample, metaBase, metaEvents, metaSections,
  officialAuthenticationExample, officialEndpoints, pendingAreas, whatsappBase,
} from "@/lib/connectyhub-api/official-reference";
import { ApiDocsTopics } from "./api-docs-navigation";

const topics = [
  ["oficial", "Visão geral"], ["oficial/inicio", "Primeiros passos"],
  ["oficial/acesso", "Acesso e disponibilidade"], ["oficial/endpoints", "WhatsApp oficial"],
  ...metaSections.map(({ id, title }) => [`oficial/${id}`, title] as const),
  ["oficial/mcp", "MCP para assistentes"], ["oficial/autenticacao", "Códigos de autenticação"],
  ["oficial/entrega", "Entrega e idempotência"], ["oficial/cobranca", "Consentimento e cobrança"],
  ["oficial/webhooks", "Webhooks"],
] as const;

const sectionStyle = "scroll-mt-44! space-y-3 text-sm leading-6";
const heading = "text-xl font-bold tracking-tight text-white";
const methods = { PATCH:"bg-amber-500/10 text-amber-300", GET: "bg-emerald-400/10 text-emerald-300", POST: "bg-sky-400/10 text-sky-300", DELETE: "bg-rose-400/10 text-rose-300" };
type Row = readonly [keyof typeof methods, string, string, string];

function Endpoints({ rows, base }: { rows: readonly Row[]; base: string }) {
  return <div className="overflow-hidden rounded-xl border border-white/10">
    <div className="break-all bg-white/[0.04] px-4 py-3 font-mono text-xs text-slate-300">{base}</div>
    <ul className="divide-y divide-white/10">
      {rows.map(([method, path, scope, summary]) => (
        <li key={method + path} className="grid gap-2 px-4 py-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] 2xl:gap-5">
          <div className="min-w-0">
            <div className="flex items-start gap-2">
              <span className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold leading-4 ${methods[method]}`}>{method}</span>
              <code className="break-all text-[13px] leading-5 text-slate-100">{path}</code>
            </div>
            <div className="mt-1.5 text-xs text-slate-400">Escopo <code className="break-all text-blue-300">{scope}</code></div>
          </div>
          <p className="min-w-0 break-words leading-6">{summary}</p>
        </li>
      ))}
    </ul>
  </div>;
}

function Example({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState("Copiar");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copiado");
    } catch {
      setStatus("Copie manualmente");
    }
    window.setTimeout(() => setStatus("Copiar"), 2500);
  }
  return <div className="overflow-hidden rounded-xl border border-white/10 bg-slate-50">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2 text-xs">
      <span className="font-semibold text-slate-300">{label}</span>
      <button type="button" onClick={copy} aria-live="polite" className="flex items-center gap-2 rounded-lg px-2 py-2 text-sky-300 hover:bg-sky-400/10">
        {status === "Copiado" ? <Check size={14}/> : <Clipboard size={14}/>}{status}
      </button>
    </div>
    <pre className="overflow-x-auto whitespace-pre-wrap break-all p-4 text-xs leading-6 text-blue-100"><code>{value}</code></pre>
  </div>;
}

const channels = [
  ["WhatsApp Business", "endpoints", WhatsAppBrandIcon],
  ["Instagram Direct", "mensagens", InstagramBrandIcon],
  ["Messenger", "mensagens", MessengerBrandIcon],
  ["Facebook", "comentarios", FacebookBrandIcon],
] as const;

const guidance: Record<string, string> = {
  conexoes: "Consulte as contas da empresa. Para conectar uma nova conta, crie uma sessão e guarde o link retornado. Acompanhe a autorização pelo ID da sessão.",
  campanhas: "Crie um rascunho, confira o custo e a versão da campanha antes de autorizar o início. Use apenas contatos com consentimento registrado.",
  mensagens: "Filtre por channel=instagram_direct ou channel=facebook_messenger. Use o ID da conversa escolhida para consultar o histórico e responder pelo mesmo canal.",
  comentarios: "Escolha network=instagram ou network=facebook. Use o comment_token retornado na listagem para responder ou moderar um comentário.",
  publicacoes: "Envie a mídia e crie um rascunho. Para agendar, defina scheduled_for e aprove a publicação.",
  leads: "Consulte os formulários da Página e importe os leads autorizados. O Pixel registra eventos do site. As conversões do WhatsApp têm uma permissão separada.",
  anuncios: "Consulte resultados e campanhas. A ativação de anúncios e a alteração do orçamento exigem permissão de escrita e um teto diário definido para o projeto.",
  catalogo: "Consulte a disponibilidade de cada recurso antes de enviar dados. Estas rotas tratam do catálogo da Meta e da medição de conversões do WhatsApp.",
};

export function OfficialApiDocs({ selected }: { selected: string }) {
  const current=topics.some(([id])=>id===selected)?selected:"oficial";
  return <article id="oficial" className="min-w-0 scroll-mt-44 space-y-9 text-slate-300">
    <header hidden={current!=="oficial"}>
      <h2 className="flex items-center gap-3 text-3xl font-bold tracking-tight text-white"><MetaLogo size={36} className="shrink-0"/>API oficial Meta</h2>
      <p className="mt-3 leading-7">Integre mensagens, comentários, publicações, leads e campanhas. Use a API REST no seu sistema ou conecte um assistente pelo <a className="text-sky-300 underline" href="#oficial/mcp">MCP</a>.</p>
      <div className="mt-4 flex flex-wrap gap-2">{channels.map(([name, id, Icon]) =>
        <a key={name} href={`#oficial/${id}`} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-300/60"><Icon size={17}/>{name}</a>
      )}</div>
      <a className="mt-4 inline-flex items-center gap-2 text-sm text-blue-700" href="#oficial/inicio">Primeiros passos →</a>
    </header>
    <section hidden={current!=="oficial/inicio"} id="oficial/inicio" className={`${sectionStyle} rounded-2xl border border-blue-400/25 bg-blue-400/5 p-5`}>
      <h3 className="text-base font-bold text-white">Primeiros passos</h3>
      <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-sky-300">
        <li>Entre no administrativo da ConnectyHub. Em <strong>API oficial Meta</strong>, escolha o projeto e abra <strong>Recursos Meta</strong>.</li>
        <li>Selecione a Página, o Instagram ou a conta de anúncios. Para WhatsApp Business, conecte o número no Chat Meta, confira o pagamento e autorize o número no projeto.</li>
        <li>Gere uma chave da empresa com os escopos necessários. Guarde-a no servidor em <code className="inline-block max-w-full break-all">CONNECTYHUB_API_KEY</code>. {extendedNotes[0]}</li>
      </ol>
      <a className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-500" href="/admin/api-oficial">Abrir painel da API oficial <ExternalLink size={15}/></a>
    </section>
    <section hidden={current!=="oficial/acesso"} id="oficial/acesso" className={sectionStyle}>
      <h3 className={heading}>O que meu projeto pode usar?</h3>
      <p>Consulte os recursos com uma chave de leitura. Em cada item de <code>data</code>, confira <code>available</code>. Se for <code>false</code>, veja o motivo em <code>reason</code> e a orientação em <code>next_action</code>.</p>
      <Example label="Consultar permissões · cURL" value={capabilitiesExample}/>
      {pendingAreas.length > 0 && <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.04] p-4">
        <h4 className="font-semibold text-amber-200">Ainda indisponíveis na API pública</h4>
        <ul className="mt-2 divide-y divide-amber-200/10">{pendingAreas.map(area =>
          <li key={area.id} className="flex flex-wrap items-center justify-between gap-1 py-2"><span>{area.label}</span><span className="text-xs text-amber-200">{area.status}</span></li>
        )}</ul>
      </div>}
    </section>
    <section hidden={current!=="oficial/endpoints"} id="oficial/endpoints" className={sectionStyle}>
      <h3 className={heading}>WhatsApp oficial</h3>
      <p>Use esta base para enviar mensagens e consultar entregas. Aqui, <code>GET /connections</code> retorna os números autorizados. Use o identificador do número como <code>connection_id</code>.</p>
      <Endpoints base={whatsappBase} rows={officialEndpoints.map(([method, path, summary, scope]) => [method, path, scope, summary])}/>
    </section>
    {metaSections.map(section => <section hidden={current!==`oficial/${section.id}`} key={section.id} id={`oficial/${section.id}`} className={sectionStyle}>
      <h3 className={heading}>{section.title}</h3>
      <p>{guidance[section.id]}</p>
      {section.id==="modelos" && <p>{extendedNotes[2]}</p>}
      {section.id==="insights" && <>
        <p>{extendedNotes[3]}</p>
        <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{[
          "GET /api/v1/meta/insights?network=facebook&days=7",
          "GET /api/v1/meta/insights?network=instagram&days=7",
          "GET /api/v1/meta/insights/posts?network=facebook&ids=12345_67890,12345_67891",
          "GET /api/v1/meta/insights/posts?network=instagram&ids=234567890,345678901"
        ].join("\n")}</pre>
        <p>Use os IDs em <code>posts</code> do resumo da mesma rede. O campo <code>unavailable</code> identifica métricas ausentes no período.</p>
      </>}
      {section.id==="anuncios" && extendedNotes.slice(4).map(note=><p key={note}>{note}</p>)}
      {extendedKeys.filter(key=>section.routes.some(([m,p])=>extendedMeta[key].path===p&&extendedMeta[key].method===m)).map(key=>
        <details key={key}><summary className="cursor-pointer font-medium">{extendedMeta[key].title} · parâmetros</summary>
        <p>MCP <code>meta_{key}</code> · {extendedNotes[1]} No MCP use idempotency_key para alterações e id para o modelo.</p>
        <Example label="Parâmetros" value={JSON.stringify({required:extendedMeta[key].required,properties:extendedMeta[key].properties},null,2)}/></details>)}

      {section.id === "catalogo" && pendingAreas.filter(area => area.id === "catalog" || area.id === "whatsapp_conversion_events").map(area =>
        <p key={area.id} className="text-amber-200">{area.label} · {area.status}. Indisponível em produção.</p>)}
      <Endpoints base={metaBase} rows={section.routes}/>
      {section.id === "mensagens" && <Example label="Listar conversas do Direct · cURL" value={`curl -H "Authorization: Bearer $CONNECTYHUB_API_KEY" "${metaBase}/conversations?channel=instagram_direct"`}/>}
    </section>)}
    <section hidden={current!=="oficial/mcp"} id="oficial/mcp" className={sectionStyle}>
      <h3 className={heading}>MCP para assistentes</h3>
      <p>Com o MCP habilitado no projeto, configure o cliente para usar <code className="break-all">POST https://www.connectyhub.com.br/api/mcp</code> com <code>Authorization: Bearer SUA_CHAVE</code> e <code>Content-Type: application/json</code>.</p>
      <p>Após <code>initialize</code> e <code>notifications/initialized</code>, consulte <code>tools/list</code> para descobrir as ferramentas da chave. Use <code>tools/call</code> para executar uma delas.</p>
      <Example label="Consultar recursos pelo MCP · JSON-RPC" value={mcpExample}/>
      <p>É possível consultar métricas, gerenciar modelos, preparar campanhas e criar anúncios em pausa. Para iniciar campanhas, ativar anúncios ou alterar orçamentos, use o painel ou a API REST.</p>
    </section>
    <section hidden={current!=="oficial/autenticacao"} id="oficial/autenticacao" className={sectionStyle}>
      <h3 className={heading}>Códigos de autenticação</h3>
      <p>Crie um modelo da categoria Autenticação e aguarde a aprovação. Seu sistema gera e valida o código. A ConnectyHub entrega a mensagem com o botão Copiar código.</p>
      <Example label="Enviar código pelo WhatsApp · HTTP" value={`POST /api/v1/whatsapp/authentication/messages HTTP/1.1
Host: www.connectyhub.com.br
Authorization: Bearer SUA_CHAVE_CONNECTYHUB
Idempotency-Key: login-request-7b2d
Content-Type: application/json

${JSON.stringify(officialAuthenticationExample, null, 2)}`}/>
      <p>Substitua os dados fictícios e informe uma data futura em ISO 8601 para <code>code_expires_at</code>.</p>
    </section>
    <section hidden={current!=="oficial/entrega"} id="oficial/entrega" className={sectionStyle}>
      <h3 className={heading}>Entrega e idempotência</h3>
      <p>Nas operações REST de escrita, envie <code>Idempotency-Key</code> com 8 a 128 caracteres. Se a conexão cair, repita a mesma requisição com a mesma chave. Envie um objeto JSON em POST e DELETE, inclusive <code>{"{}"}</code> quando não houver campos. Para arquivos, use <code>multipart/form-data</code>.</p>
      <p>No WhatsApp, <code>accepted</code> indica que a Meta aceitou o envio. Para confirmar a entrega, procure <code>delivered</code> no webhook ou consulte a mensagem pelo ID. Em caso de <code>uncertain</code>, confira o resultado antes de tentar de novo.</p>
    </section>
    <section hidden={current!=="oficial/cobranca"} id="oficial/cobranca" className={sectionStyle}>
      <h3 className={heading}>Janela, consentimento e cobrança</h3>
      <p>No WhatsApp, texto, mídia e listas avulsas exigem uma janela de atendimento de 24 horas. Fora dela, use um modelo aprovado com consentimento registrado. Respeite os descadastros. O faturamento depende da modalidade do número. Na modalidade direta, a empresa paga à Meta.</p>
    </section>
    <section hidden={current!=="oficial/webhooks"} id="oficial/webhooks" className={sectionStyle}>
      <h3 className={heading}>Webhooks</h3>
      <p>Cadastre uma URL HTTPS pública e guarde o segredo da assinatura separado da chave da API. Em Recursos Meta, selecione os eventos da empresa.</p>
      <ul className="flex flex-wrap gap-2">{metaEvents.map(event => <li key={event} className="break-all rounded-lg bg-white/5 px-2 py-1 font-mono text-xs text-sky-200">{event}</li>)}</ul>
      <p>No WhatsApp, acompanhe mensagens recebidas e estados de entrega pelo prefixo <code>whatsapp.message.</code> Valide a assinatura HMAC v1 sobre o corpo bruto, elimine duplicatas por <code>event_id</code> e responda com 2xx. Veja o cálculo no <a className="text-sky-300 underline" href="/admin/documentacao/oficial/guide.md">guia completo</a>.</p>
    </section>
  </article>;
}

export function OfficialApiDocsDownloads() {
  return <div id="oficial/arquivos" className="scroll-mt-44 space-y-4 rounded-xl border border-blue-400/25 p-5 text-sm">
    <h2 className="font-bold text-white">Arquivos da API oficial</h2>
    <p className="leading-6 text-slate-300">O OpenAPI inclui as duas bases REST. Use o servidor indicado em cada rota. A base padrão é a do WhatsApp.</p>
    <a className="flex items-center gap-2 text-blue-200 hover:underline" href="/admin/documentacao/oficial/openapi.json" download="connectyhub-oficial-openapi.json"><Download size={16}/>Baixar OpenAPI JSON</a>
    <a className="flex items-center gap-2 text-blue-200 hover:underline" href="/admin/documentacao/oficial/guide.md" download="connectyhub-oficial.md"><Download size={16}/>Baixar guia completo</a>
  </div>;
}

export function OfficialDocsNavigation({ selected }: { selected: string }) {
  return <ApiDocsTopics title="API oficial Meta" selected={selected} items={topics}/>;
}
