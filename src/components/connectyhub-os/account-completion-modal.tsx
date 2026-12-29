"use client";

import { useState, type FormEvent, type InputHTMLAttributes } from "react";
import { Building2, Loader2, UserRound } from "lucide-react";
import { formatBrazilPhoneInput, formatCnpjInput, formatCpfInput, normalizeBrazilPhoneForApi } from "@/lib/account/input-format";
import { cn } from "@/lib/utils";
import { useWhatsappRelease, WhatsappReleaseWait } from "./whatsapp-release";

export type AccountCompletionClientStatus = {
  isComplete: boolean;
  missingFields: string[];
  fullName: string | null;
  email: string | null;
  phone: string | null;
  phoneNormalized: string | null;
  phoneVerified: boolean;
  phoneWhatsappExists: boolean | null;
  cpfPreview: string | null;
  documentType: "cpf" | "cnpj" | null;
  accountType: "person" | "company" | null;
  companyName: string | null;
  signupCompletedAt: string | null;
  isPlatformAdmin: boolean;
};

/** Where the person continues: what they were opening, or the guided setup of the company. */
function nextPage() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/dashboard\/[\w/-]+$/.test(next) && next !== "/dashboard/minha-conta" ? next : "/dashboard/comecar";
}

/** Step one: only the account. The company is created later, in the guided setup. */
export function AccountCompletionModal({ status, onCompleted }: { status: AccountCompletionClientStatus | null; onCompleted: (status: AccountCompletionClientStatus) => void }) {
  const [fullName, setFullName] = useState(status?.fullName ?? "");
  const [company, setCompany] = useState(status?.accountType === "company");
  const [companyName, setCompanyName] = useState(status?.companyName ?? "");
  const [phone, setPhone] = useState(formatBrazilPhoneInput(status?.phone ?? ""));
  const [documentValue, setDocumentValue] = useState("");
  // Someone who reloads the page after sending the form only has the WhatsApp left.
  const [waiting, setWaiting] = useState(status?.missingFields.join() === "phone_verification");
  const flow = useWhatsappRelease(() => window.setTimeout(() => window.location.assign(nextPage()), 1200));
  if (!status || status.isComplete) return null;

  async function save() {
    const response = await fetch("/api/account/completion", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, companyName: company ? companyName : null, accountType: company ? "company" : "person",
        ...(documentValue ? { document: documentValue, documentType: company ? "cnpj" : "cpf" } : {}) }),
    });
    const data = await response.json().catch(() => null) as { accountCompletion?: AccountCompletionClientStatus; error?: string } | null;
    if (!response.ok || !data?.accountCompletion) throw new Error(data?.error ?? "Não foi possível salvar o cadastro.");
    if (!data.accountCompletion.isComplete) return true;
    onCompleted(data.accountCompletion);
    return false;
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const number = normalizeBrazilPhoneForApi(phone);
    if (!number) { flow.setError("Informe um WhatsApp válido com DDD."); return; }
    void flow.open(number, async () => {
      const ready = await save();
      if (ready) setWaiting(true);
      return ready;
    });
  }
  const savedDocument = status.cpfPreview && status.documentType === (company ? "cnpj" : "cpf") ? status.cpfPreview : null;

  return (
    <div className="ch-dialog-frame fixed inset-0 z-[10000] grid place-items-center px-3 sm:px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="signup-title" className="w-full max-w-[460px] rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl sm:p-6">
        <h2 id="signup-title" className="text-xl font-semibold">{flow.released ? "Tudo certo" : waiting ? "Falta só o WhatsApp" : "Crie a sua conta"}</h2>
        {waiting ? <div className="mt-3"><WhatsappReleaseWait flow={flow} doneText="Sua conta foi liberada!" onEdit={() => { setWaiting(false); flow.setError(null); }}
          onOpen={() => void flow.open(normalizeBrazilPhoneForApi(phone) ?? "")} /></div>
        : <form className="mt-4 grid gap-3.5" onSubmit={submit}>
          <div role="radiogroup" aria-label="Tipo de cadastro" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {[{ label: "Pessoa física", value: false, icon: UserRound }, { label: "Empresa", value: true, icon: Building2 }].map(option => (
              <button key={option.label} type="button" role="radio" aria-checked={company === option.value}
                onClick={() => { setCompany(option.value); setDocumentValue(""); flow.setError(null); }}
                className={cn("inline-flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition", company === option.value ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
                <option.icon className="size-4" aria-hidden="true" />{option.label}
              </button>
            ))}
          </div>
          <Field label={company ? "Nome do responsável" : "Nome completo"} autoComplete="name" value={fullName} onChange={setFullName} required minLength={3} />
          {company ? <Field label="Nome da empresa" autoComplete="organization" value={companyName} onChange={setCompanyName} required minLength={2} maxLength={120} /> : null}
          <Field label={company ? "CNPJ" : "CPF"} inputMode="numeric" value={documentValue} required={!savedDocument} maxLength={company ? 18 : 14}
            placeholder={savedDocument ?? (company ? "00.000.000/0000-00" : "000.000.000-00")} onChange={value => setDocumentValue(company ? formatCnpjInput(value) : formatCpfInput(value))} />
          <Field label="WhatsApp" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(47) 99999-9999" maxLength={19} value={phone} onChange={value => setPhone(formatBrazilPhoneInput(value))} required />
          {flow.error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{flow.error}</p> : null}
          <button type="submit" disabled={flow.working} className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-[15px] font-semibold text-white transition hover:bg-blue-600 disabled:opacity-60">
            {flow.working ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : null}Enviar cadastro
          </button>
          <p className="text-center text-[13px] leading-5 text-slate-500">O WhatsApp abre com uma mensagem pronta. É só enviar para liberar a conta.</p>
        </form>}
      </div>
    </div>
  );
}

function Field({ label, onChange, ...input }: { label: string; onChange: (value: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "onChange">) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <input {...input} onChange={event => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[15px] text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10" />
    </label>
  );
}
