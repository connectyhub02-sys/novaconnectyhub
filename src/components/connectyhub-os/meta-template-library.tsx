"use client";
import { useEffect, useRef, useState } from "react";
import {TemplateSubmissionDialog,type SubmissionState} from "./meta-template-submission";
import type {TemplateSubmissionReceipt} from "@/lib/meta/template-review-policy";
import { TemplatePhone } from "./meta-template-phone";
import { RefreshCw, ShieldCheck, X } from "lucide-react";
import { creationPayload, supportedTemplate, type LibraryTemplate } from "@/lib/meta/template-library-policy";
import { officialField as field, officialPrimary as primary, officialSecondary as secondary } from "./meta-whatsapp-types";

async function call<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try { response = await fetch(url, { cache: "no-store", ...options }); }
  catch { throw { message: options?.method === "POST" ? "Conexão interrompida. Confira Meus modelos antes de tentar novamente." : "Não foi possível consultar a Meta.", uncertain: options?.method === "POST" }; }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw { message: data?.error || "A consulta não foi concluída.", uncertain: !!data?.uncertain || (!data && options?.method === "POST") };
  return data;
}
function message(error: unknown) { return error && typeof error === "object" && "message" in error ? String(error.message) : "Não foi possível concluir."; }
function Preview({ model }: { model: LibraryTemplate }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800"><div className="rounded-xl bg-white p-4 shadow-sm">{model.header && <strong className="mb-2 block">{model.header}</strong>}<p className="whitespace-pre-wrap break-words">{model.body}</p>{model.footer && <p className="mt-3 text-xs text-slate-500">{model.footer}</p>}</div>{model.buttons?.map((b, i) => <div key={i} className="mt-2 rounded-lg bg-white p-2 text-center text-blue-600">{b.text}</div>)}</div>;
}
export function MetaTemplateLibrary({ sender, admin, destination, onCreated }: { sender: string; admin: boolean; destination: string; onCreated: (receipt:TemplateSubmissionReceipt) => void }) {
  const [language, setLanguage] = useState("pt_BR"), [search, setSearch] = useState(""), [query, setQuery] = useState("");
  const [data, setData] = useState<LibraryTemplate[]>([]), [after, setAfter] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [selected, setSelected] = useState<LibraryTemplate | null>(null), [revision, setRevision] = useState(0);
  const url = `/api/dashboard/integrations/meta/whatsapp/library?sender=${encodeURIComponent(sender)}${admin ? "&admin=1" : ""}`;
  const queryUrl = `${url}&language=${language}&search=${encodeURIComponent(query)}`;
  const generation = useRef(0);
  useEffect(() => { const timer = setTimeout(() => setQuery(search), 350); return () => clearTimeout(timer); }, [search]);
  useEffect(() => {
    const current = ++generation.current; const abort = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset the view when the account-scoped external request changes.
    setData([]); setAfter(null); setSelected(null); setError(""); setBusy(!!sender);
    if (sender) void call<{ data: LibraryTemplate[]; after: string | null }>(queryUrl, { signal: abort.signal }).then(result => { if (generation.current === current) { setData(result.data); setAfter(result.after); } }).catch(error => { if (generation.current === current) setError(message(error)); }).finally(() => { if (generation.current === current) setBusy(false); });
    return () => { generation.current = current + 1; abort.abort(); };
  }, [queryUrl, sender, revision]);
  async function more() {
    if (!after || busy) return; const current = generation.current; setBusy(true); setError("");
    try { const result = await call<{ data: LibraryTemplate[]; after: string | null }>(`${queryUrl}&after=${encodeURIComponent(after)}`); if (current === generation.current) { setData(old => [...old, ...result.data.filter(t => !old.some(x => x.id === t.id))]); setAfter(result.after === after ? null : result.after); } }
    catch (error) { if (current === generation.current) setError(message(error)); } finally { if (current === generation.current) setBusy(false); }
  }
  return <div className="space-y-5"><div className="flex gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-blue-900"><ShieldCheck className="shrink-0" size={22}/><div><strong>Prontos da Meta</strong><p className="mt-1 text-sm">Textos originais da biblioteca oficial. Configure os botões e crie uma cópia na conta selecionada.</p></div></div>
    {!sender ? <p className="text-sm text-slate-600">Selecione um número conectado para consultar a biblioteca.</p> : <><div className="flex flex-wrap items-center gap-3"><input className={`${field} min-w-48 flex-1`} aria-label="Buscar na biblioteca Meta" value={search} maxLength={150} onChange={e => setSearch(e.target.value)} placeholder="Buscar uma mensagem"/><select className={`${field} w-auto`} aria-label="Idioma da biblioteca Meta" value={language} onChange={e => setLanguage(e.target.value)}><option value="pt_BR">Português (Brasil)</option><option value="en_US">Inglês</option><option value="es">Espanhol</option></select><button className={secondary} disabled={busy} onClick={() => setRevision(r => r + 1)}><RefreshCw size={16}/>Atualizar</button></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.map(t => <article key={t.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4"><div className="max-h-64 overflow-hidden"><Preview model={t}/></div><h3 className="mt-4 break-words font-semibold">{t.name.replaceAll("_", " ")}</h3><p className="my-2 text-xs text-slate-500">{t.category === "UTILITY" ? "Utilidade" : t.category} · {t.language}</p><button className={secondary} onClick={() => setSelected(t)}>Ver e configurar</button></article>)}</div>
    {busy && <p role="status" className="text-sm text-slate-500">Consultando a Meta…</p>}{!busy && !error && data.length === 0 && <p className="text-sm text-slate-500">Nenhum modelo retornado. Experimente outro idioma ou busca.</p>}{after && <button disabled={busy} className={secondary} onClick={more}>Carregar mais modelos</button>}</>}
    {selected && <Create key={`${sender}:${selected.id}`} model={selected} url={url} destination={destination} onClose={() => setSelected(null)} onCreated={result => {setSelected(null);onCreated(result); }}/>}
  </div>;
}
function Create({ model, url, destination, onClose, onCreated }: { model: LibraryTemplate; url: string; destination: string; onClose: () => void; onCreated: (result: TemplateSubmissionReceipt & { name: string; auditPending: boolean }) => void }) {
  const [name, setName] = useState(model.name), [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(""), [uncertain, setUncertain] = useState(false);
  const [submission,setSubmission]=useState<SubmissionState|null>(null);
  const lock = useRef(false), required = (model.buttons || []).filter(b => ["URL", "PHONE_NUMBER"].includes(b.type));
  const [buttons, setButtons] = useState(required.map(() => ({ url: "", example: "", phone: "" })));
  let invalid = ""; try { creationPayload(model, { name, buttons }); } catch (error) { invalid = message(error); }
  const unsupported = supportedTemplate(model);
  function change(index: number, key: string, value: string) { setButtons(old => old.map((b, i) => i === index ? { ...b, [key]: value } : b)); setConfirmed(false); }
  async function submit() {
    if (!confirmed || invalid || uncertain || lock.current) return; lock.current = true; setBusy(true); setError("");setSubmission({phase:"sending"});
    try { const result=await call<TemplateSubmissionReceipt & {name:string;auditPending:boolean}>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, language: model.language, libraryName: model.name, buttons }) });if(!result.id)throw {message:"Recebimento não confirmado. Confira Meus modelos antes de reenviar.",uncertain:true};setUncertain(true);onCreated({...result,...(result.auditPending?{warning:"A Meta recebeu o modelo. O registro complementar de auditoria está pendente."}:{})}); }
    catch (error) { const unknown=!!(error && typeof error === "object" && "uncertain" in error && error.uncertain);setError(message(error));setSubmission({phase:"error",message:message(error),uncertain:unknown});if(unknown)setUncertain(true); } finally { lock.current = false; setBusy(false); }
  }
  return <><TemplateSubmissionDialog state={submission} onClose={()=>setSubmission(null)} onLibrary={onClose}/><div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-label="Criar modelo da biblioteca Meta" className="max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-semibold">Criar na minha conta Meta</h2><p className="mt-2 text-sm text-blue-700">Destino: {destination}</p></div><button aria-label="Fechar configuração" autoFocus disabled={busy} className={secondary} onClick={onClose}><X size={18}/></button></div><div className="my-6 grid gap-6 lg:grid-cols-2"><fieldset disabled={busy || uncertain} className="space-y-4"><label className="block text-sm">Nome do modelo<input className={`${field} mt-1`} value={name} maxLength={512} onChange={e => { setName(e.target.value); setConfirmed(false); }}/></label>{required.map((b, i) => <div key={i}>{b.type === "PHONE_NUMBER" ? <label className="block text-sm">Telefone · {b.text}<input className={field} placeholder="+5548999999999" value={buttons[i].phone} onChange={e => change(i, "phone", e.target.value)}/></label> : <><label className="block text-sm">Link HTTPS · {b.text}<input className={field} placeholder="https://suaempresa.com.br/pedido/{{1}}" value={buttons[i].url} onChange={e => change(i, "url", e.target.value)}/></label>{buttons[i].url.endsWith("{{1}}") && <label className="mt-3 block text-sm">Link completo de exemplo<input className={field} value={buttons[i].example} onChange={e => change(i, "example", e.target.value)}/></label>}</>}</div>)}<p className="text-xs text-slate-500">O texto é fixo. As variáveis da mensagem serão preenchidas no envio.</p></fieldset><TemplatePhone destination={destination} template={{ id: model.id, name: model.name, status: "Prévia", category: model.category, language: model.language, components: [ ...(model.header ? [{ type: "HEADER", text: model.header }] : []), { type: "BODY", text: model.body }, ...(model.footer ? [{ type: "FOOTER", text: model.footer }] : []), { type: "BUTTONS", buttons: model.buttons || [] } ] }}/></div>{unsupported ? <p className="text-sm text-amber-800">{unsupported}</p> : <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 accent-blue-600" checked={confirmed} disabled={busy || uncertain} onChange={e => setConfirmed(e.target.checked)}/>Conferi a conta e quero criar este modelo real na Meta. Nenhuma mensagem será enviada.</label>}{invalid && <p className="mt-3 text-sm text-amber-800">{invalid}</p>}{error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}<div className="mt-6 flex flex-wrap justify-end gap-3"><button disabled={busy} className={secondary} onClick={onClose}>{uncertain ? "Fechar e conferir Meus modelos" : "Cancelar"}</button><button className={primary} disabled={busy || uncertain || !confirmed || !!invalid} onClick={submit}>{busy ? "Criando…" : "Criar na minha conta Meta"}</button></div></section></div></>;
}
