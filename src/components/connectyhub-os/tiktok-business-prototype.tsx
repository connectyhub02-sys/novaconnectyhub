"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, BarChart3, CheckCircle2, Link2, MessagesSquare, Send, Share2, Sparkles, Video, type LucideIcon } from "lucide-react";
import { SocialBrandMark } from "./social-brand-marks";

type Tab = "conexao" | "publicar" | "resultados" | "comentarios";
const tabs: { id: Tab; label: string; Icon: LucideIcon; color: string }[] = [
  { id: "conexao", label: "Conexão", Icon: Link2, color: "#0891b2" },
  { id: "publicar", label: "Publicar", Icon: Share2, color: "#db2777" },
  { id: "resultados", label: "Resultados", Icon: BarChart3, color: "#2563eb" },
  { id: "comentarios", label: "Comentários", Icon: MessagesSquare, color: "#ea580c" },
];
const comments = [
  { id: "1", author: "cliente_exemplo1", text: "Vocês entregam em Itajaí?", draft: "Entregamos sim! O prazo e o valor aparecem quando você informa o CEP na nossa loja. Quer ajuda para escolher?" },
  { id: "2", author: "cliente_exemplo2", text: "Amei o azul! Tem tamanho M?", draft: "Que bom que gostou! O tamanho M está disponível no azul. O link da loja está no nosso perfil." },
  { id: "3", author: "cliente_exemplo3", text: "Aceita Pix?", draft: "Aceitamos Pix e cartão. Você escolhe na hora de finalizar o pedido na loja." },
];
const primary = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50";
const card = "rounded-xl border border-slate-200 bg-white p-4 text-slate-900";
const pill = "rounded-md px-2 py-0.5 text-[12px] font-medium";

export function TiktokBusinessPrototype() {
  const [tab, setTab] = useState<Tab>("conexao");
  const [link, setLink] = useState<"off" | "review" | "on">("off");
  const [file, setFile] = useState(false);
  const [caption, setCaption] = useState("Coleção de verão: conheça as novas cores");
  const [privacy, setPrivacy] = useState("");
  const [allowComments, setAllowComments] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [posted, setPosted] = useState(false);
  const [drafting, setDrafting] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});

  // The reviewers read English; the panel stays in Portuguese, as the clients see it.
  const guide = tab === "conexao"
    ? link === "on" ? "Step 1 of 4. The business is connected and can disconnect at any time."
      : link === "review" ? "Step 1 of 4. The business reviews each permission, then continues to TikTok's official page to sign in and approve."
      : "Step 1 of 4. A business owner connects their own TikTok account from the ConnectyHub dashboard."
    : tab === "publicar" ? posted ? "Step 2 of 4. The video was sent to the business's own account." : "Step 2 of 4. The business picks its own video, writes the caption, chooses who can see it and confirms before anything is posted."
    : tab === "resultados" ? "Step 3 of 4. The business sees metrics for its own account and videos only."
    : Object.keys(replies).length ? "Step 4 of 4. The reply is posted under the comment, after a person approved it." : "Step 4 of 4. The business reads comments on its own videos. The AI assistant drafts a reply and a person approves or edits it.";

  return <div className="mx-auto w-full max-w-5xl space-y-3">
    <div className="flex items-center gap-3">
      <Link href="/admin/conexoes" aria-label="Voltar para Contas conectadas" className={`${secondary} w-9 px-0`}><ArrowLeft size={16}/></Link>
      <SocialBrandMark brand="tiktok" size={32}/>
      <h1 className="text-[18px] font-semibold" style={{ color: "var(--ch-text)" }}>TikTok para empresas</h1>
    </div>
    <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-slate-900 px-4 py-2.5 text-[14px] leading-5 text-white">
      <span className="rounded-md bg-amber-300 px-2 py-0.5 text-[12px] font-semibold text-slate-900">Prototype, sample data</span><span lang="en">{guide}</span>
    </p>
    <nav aria-label="TikTok para empresas" className="flex justify-between gap-x-1 border-b border-slate-200 sm:justify-start sm:gap-x-5">
      {tabs.map(({ id, label, Icon, color }) => <button key={id} type="button" disabled={id !== "conexao" && link !== "on"} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}
        className={`-mb-px inline-flex flex-col items-center gap-0.5 border-b-2 px-0.5 pb-1.5 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-45 sm:flex-row sm:gap-1.5 sm:px-1 sm:pb-2.5 sm:pt-1 sm:text-sm ${tab === id ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-blue-600"}`}>
        <Icon size={16} strokeWidth={2.25} aria-hidden="true" style={{ color }}/>{label}</button>)}
    </nav>

    {tab === "conexao" && (link === "off" ? <section className={`${card} flex flex-wrap items-center gap-3`}>
      <div className="min-w-0 flex-1"><h2 className="text-[15px] font-semibold">Conta do TikTok</h2><p className="text-[13px] text-slate-600">Publique vídeos, veja resultados e responda comentários.</p></div>
      <button type="button" className={primary} onClick={() => setLink("review")}><Link2 size={14}/>Conectar TikTok</button>
    </section> : link === "review" ? <section className={card}>
      <h2 className="text-[15px] font-semibold">A ConnectyHub vai pedir ao TikTok</h2>
      <ul className="my-2 list-disc space-y-1 pl-5 text-[14px]"><li>Ver o nome e a foto do seu perfil</li><li>Publicar os vídeos que você aprovar</li><li>Ver os resultados da sua conta e dos seus vídeos</li><li>Ler e responder os comentários dos seus vídeos</li></ul>
      <p className="text-[13px] text-slate-600">Você entra e autoriza na página oficial do TikTok. A ConnectyHub não vê a sua senha.</p>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={primary} onClick={() => setLink("on")}>Continuar para o TikTok</button><button type="button" className={secondary} onClick={() => setLink("off")}>Cancelar</button></div>
    </section> : <section className={`${card} flex flex-wrap items-center gap-3`}>
      <CheckCircle2 size={24} className="text-emerald-600" aria-hidden="true"/>
      <div className="min-w-0 flex-1"><h2 className="text-[15px] font-semibold">Loja Exemplo <span className="font-normal text-slate-500">@loja_exemplo</span></h2><p className="text-[13px] text-slate-600">Conectada. Ao desconectar, a ConnectyHub deixa de acessar a conta.</p></div>
      <button type="button" className={secondary} onClick={() => setLink("off")}>Desconectar</button>
    </section>)}

    {tab === "publicar" && (posted ? <section className={`${card} flex flex-wrap items-center gap-3`}>
      <CheckCircle2 size={24} className="text-emerald-600" aria-hidden="true"/><div><h2 className="text-[15px] font-semibold">{caption}</h2><p className="text-[13px] text-slate-600">Publicado em @loja_exemplo.</p></div>
    </section> : <section className={`${card} grid gap-5 sm:grid-cols-[190px_1fr]`}>
      {file ? <div className="flex h-52 flex-col justify-end rounded-xl bg-teal-800 p-3 text-white sm:h-80"><strong className="text-[14px]">Coleção de verão</strong><span className="text-[12px]">0:18</span></div>
        : <div className="flex h-52 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 sm:h-80"><Video size={24} className="text-slate-500" aria-hidden="true"/><button type="button" className={secondary} onClick={() => setFile(true)}>Escolher vídeo</button></div>}
      <div className="space-y-3 text-[14px]">
        <p className="text-slate-600">Publicar em <strong className="text-slate-900">@loja_exemplo</strong></p>
        <label className="block font-medium">Legenda<textarea rows={3} value={caption} onChange={e => setCaption(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 font-normal"/></label>
        <label className="block font-medium">Quem pode ver<select value={privacy} onChange={e => setPrivacy(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2 font-normal"><option value="">Escolha</option><option>Todos</option><option>Amigos</option><option>Somente eu</option></select></label>
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={allowComments} onChange={e => setAllowComments(e.target.checked)}/>Permitir comentários</label>
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>Confirmo que posso usar este vídeo e quero enviá-lo ao TikTok.</label>
        <button type="button" className={primary} disabled={!file || !caption.trim() || !privacy || !confirmed} onClick={() => setPosted(true)}><Send size={14}/>Publicar no TikTok</button>
      </div>
    </section>)}

    {tab === "resultados" && <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Visualizações", "12.480"], ["Curtidas", "934"], ["Comentários", "58"], ["Seguidores", "3.216"]].map(([label, value]) => <div key={label} className={card}><dt className="text-[13px] text-slate-600">{label}</dt><dd className="text-[22px] font-semibold">{value}</dd></div>)}</dl>
      <section className={card}><h2 className="mb-1 text-[15px] font-semibold">Vídeos da conta</h2>
        <table className="w-full text-left text-[13px]"><thead><tr className="text-slate-600"><th className="py-2 font-medium">Vídeo</th><th className="pr-3 font-medium">Views</th><th className="pr-3 font-medium">Curtidas</th><th className="pr-3 font-medium">Coment.</th></tr></thead>
          <tbody>{[["Coleção de verão", "4.310", "402", "3"], ["Bastidores da loja", "5.120", "371", "31"], ["Como escolher o tamanho", "3.050", "161", "24"]].map(row => <tr key={row[0]} className="border-t border-slate-200">{row.map((cell, i) => <td key={i} className="py-2 pr-3">{cell}</td>)}</tr>)}</tbody></table>
      </section>
    </>}

    {tab === "comentarios" && <>
      <p className="text-[13px] text-slate-600">O agente escreve e você confere antes de enviar.</p>
      {comments.map(c => <article key={c.id} className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]"><span><strong>@{c.author}</strong> <span className="text-slate-500">em Coleção de verão</span></span><span className={`${pill} ${replies[c.id] ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>{replies[c.id] ? "Respondido" : "A responder"}</span></div>
        <p className="my-2 text-[14px]">{c.text}</p>
        {replies[c.id] ? <p className="rounded-lg bg-slate-100 p-3 text-[14px]"><strong className="block text-[13px]">Loja Exemplo</strong>{replies[c.id]}</p>
          : drafting === c.id ? <div className="space-y-2 rounded-lg bg-blue-50 p-3"><label className="block text-[13px] font-medium">Sugestão do agente<textarea rows={2} value={draft} onChange={e => setDraft(e.target.value)} className="mt-1 w-full rounded-lg border border-blue-200 bg-white p-2 text-[14px] font-normal"/></label>
            <div className="flex flex-wrap gap-2"><button type="button" className={primary} disabled={!draft.trim()} onClick={() => { setReplies(r => ({ ...r, [c.id]: draft.trim() })); setDrafting(null); }}><Send size={14}/>Aprovar e enviar</button><button type="button" className={secondary} onClick={() => setDrafting(null)}>Agora não</button></div></div>
          : <button type="button" className={secondary} onClick={() => { setDraft(c.draft); setDrafting(c.id); }}><Sparkles size={14} className="text-violet-600"/>Sugerir resposta</button>}
      </article>)}
    </>}
  </div>;
}
