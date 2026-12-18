"use client";
import { useState } from "react";
import { ModelActions, type ModelAction } from "./meta-model-actions";
import type {TemplateSubmissionReceipt} from "@/lib/meta/template-review-policy";
import {TemplateSubmissionDialog} from "./meta-template-submission";
import { MetaTemplateLibrary } from "./meta-template-library";
import { LayoutTemplate, Plus, ChevronRight, Download, ShieldCheck, FolderOpen, Sparkles, Smartphone } from "lucide-react";
import { TemplateEditor, type TemplateDraft } from "./meta-template-editor";
import { TemplateMessage, TemplatePhone } from "./meta-template-phone";
import {
  officialTemplatePresets,
  variableCount,
  type OfficialTemplate,
} from "@/lib/meta/whatsapp-workspace-policy";
import {
  officialField as field,
  officialPrimary as primary,
  officialSecondary as secondary,
  officialStatus,
} from "./meta-whatsapp-types";
export function OfficialTemplatePreview({
  template,
  values = [],
}: {
  template: OfficialTemplate;
  values?: string[];
}) {
  return <TemplateMessage template={template} values={values}/>;
}

export function OfficialVariables({
  text,
  values,
  onChange,
  examples = false,
}: {
  text: string;
  values: string[];
  onChange: (values: string[]) => void;
  examples?: boolean;
}) {
  let count = 0;
  try {
    count = variableCount(text);
  } catch {
    return (
      <p className="text-xs text-amber-700">
        Use variáveis consecutivas, como {"{{1}}"} e {"{{2}}"}.
      </p>
    );
  }
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <label key={i} className="block text-xs text-slate-500">
          {examples ? "Exemplo para aprovação" : "Valor que será enviado"}{" "}
          {"{{" + (i + 1) + "}}"}
          <input
            required
            className={`${field} mt-1`}
            value={values[i] ?? ""}
            maxLength={500}
            onChange={(e) => {
              const next = Array.from(
                { length: count },
                (_, j) => values[j] ?? "",
              );
              next[i] = e.target.value;
              onChange(next);
            }}
          />
        </label>
      ))}
    </>
  );
}
export function OfficialModels({
  templates,
  connected,
  busy,
  onCreate, onManage,
  onError,
  librarySender = "",
  libraryAdmin = false,
  libraryDestination = "",
  onLibraryCreated,
}: {
  templates: OfficialTemplate[];
  connected: boolean;
  busy: boolean;
  onManage?: ModelAction;
  onCreate: (body: Record<string, unknown>) => Promise<TemplateSubmissionReceipt | void>;
  onError: string | null;
  librarySender?: string;
  libraryAdmin?: boolean;
  libraryDestination?: string;
  onLibraryCreated?: () => void;
}) {
  const [source, setSource] = useState<"meta" | "suggestions" | "mine">("mine");
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [receipt,setReceipt]=useState<TemplateSubmissionReceipt|null>(null);
  const [editorVersion, setEditorVersion] = useState(0);
  const [selected, setSelected] = useState<OfficialTemplate | null>(null);
  function edit(next: TemplateDraft) {
    setDraft(next); setEditorVersion(v => v + 1); setSelected(null);
    requestAnimationFrame(() => document.getElementById("official-template-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  return <div className="space-y-6 p-5 lg:p-7">
    <TemplateSubmissionDialog state={receipt?{phase:"success",receipt}:null} onClose={()=>setReceipt(null)} onLibrary={()=>setReceipt(null)}/>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold tracking-tight text-slate-900">Sua biblioteca de mensagens</h2><p className="mt-1 text-sm text-slate-500">Escolha um ponto de partida. Personalize. Comece uma boa conversa.</p></div>
      <button disabled={busy} className={primary} onClick={() => edit({ name: "", text: "", category: "MARKETING", buttons: [] })}><Plus size={16}/>Criar meu modelo</button>
    </div>
    {!draft && <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Bibliotecas de modelos">
      {([{ id: "meta", label: "Prontos da Meta", description: "Textos da biblioteca oficial", Icon: ShieldCheck }, { id: "suggestions", label: "Sugestões ConnectyHub", description: "Ideias para adaptar ao seu negócio", Icon: Sparkles }, { id: "mine", label: "Meus modelos", description: "Mensagens da conta selecionada", Icon: FolderOpen }] as const).map(({ id, label, description, Icon }) => <button key={id} aria-pressed={source === id && !draft} className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${source === id && !draft ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"}`} onClick={() => { setSource(id); setSelected(null); }}><span className="rounded-xl bg-blue-50 p-2.5 text-blue-600"><Icon size={21}/></span><span><strong className="block text-sm font-semibold">{label}</strong><small className="mt-1 block text-xs font-normal text-slate-500">{description}</small></span></button>)}
    </div>}
    {draft && <div id="official-template-editor" className="scroll-mt-5"><TemplateEditor uploadUrl={`/api/dashboard/integrations/meta/whatsapp/template-media?sender=${encodeURIComponent(librarySender)}${libraryAdmin ? "&admin=1" : ""}`} key={editorVersion} initial={draft} destination={libraryDestination} connected={connected} busy={busy} onCancel={() => {setDraft(null);setSource("mine");}} onCreate={onCreate} onSubmitted={result=>{setReceipt(result);setDraft(null);setSource("mine");}}/></div>}
    {source === "meta" && !draft && <MetaTemplateLibrary key={`${libraryAdmin}:${librarySender}`} admin={libraryAdmin} sender={librarySender} destination={libraryDestination} onCreated={result => {setReceipt(result);onLibraryCreated?.(); setSource("mine"); }}/ >}
    {source === "suggestions" && !draft && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{officialTemplatePresets.map(p => <button key={p.name} className="group rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-blue-400 hover:shadow-sm" onClick={() => edit({ ...p })}><LayoutTemplate className="mb-4 text-blue-600" size={22}/><strong className="text-sm text-slate-900">{p.title}</strong><p className="mt-2 text-xs leading-relaxed text-slate-500">{p.category === "MARKETING" ? "Marketing" : "Utilidade"} · Personalizável</p><p className="mt-5 flex items-center gap-1 text-xs font-semibold text-blue-600">Usar modelo <ChevronRight size={14}/></p></button>)}</div>}
    {source === "mine" && !draft && <>
      {onError && <p role="alert" className="text-sm text-amber-700">{onError}</p>}
      {selected && <div className="overflow-hidden rounded-2xl border border-blue-100"><div className="flex items-center justify-between gap-3 bg-white p-4"><div><strong className="break-all text-sm">{selected.name}</strong><p className="mt-1 text-xs text-slate-500">{officialStatus[selected.status] || selected.status} · {selected.language}</p></div><button className={secondary} onClick={() => setSelected(null)}>Fechar prévia</button></div><TemplatePhone template={selected} destination={libraryDestination}/></div>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{templates.map(t => <article key={t.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-slate-50/60 p-4"><div className="mb-4 flex items-start justify-between gap-2"><strong className="break-all text-sm font-semibold text-slate-800">{t.name}</strong><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${t.status === "APPROVED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{officialStatus[t.status] || t.status}</span></div><div className="max-h-64 overflow-y-auto"><OfficialTemplatePreview template={t}/></div><p className="mt-3 text-xs text-slate-400">{t.language}</p><div className="mt-auto flex flex-wrap gap-2 pt-4"><button className={secondary} onClick={() => { setSelected(t); requestAnimationFrame(() => document.querySelector('[aria-label="Prévia no celular"]')?.scrollIntoView({ behavior: "smooth", block: "center" })); }}><Smartphone size={14}/>Ver no celular</button><button className={secondary} onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(t, null, 2)], { type: "application/json" }));
        const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${t.name.replace(/[^a-z0-9_]/gi, "_")}.json`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}><Download size={14}/>Baixar detalhes</button></div>{connected&&onManage&&<ModelActions key={JSON.stringify(t.components)} model={t} busy={busy} save={onManage}/>}</article>)}</div>
      {!templates.length && <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/40 p-10 text-center"><FolderOpen className="mx-auto mb-3 text-blue-400" size={30}/><p className="text-sm font-medium text-slate-700">{connected ? "Seus modelos começam aqui" : "Conecte seu WhatsApp para ver os modelos"}</p><p className="mt-2 text-sm text-slate-500">{connected ? "Crie uma mensagem ou escolha uma das bibliotecas acima." : "Selecione um número conectado para consultar a conta."}</p></div>}
    </>}
  </div>;
}
