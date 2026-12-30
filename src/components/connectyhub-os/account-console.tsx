"use client";

import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, Camera, KeyRound, Loader2, Pencil, ShieldCheck } from "lucide-react";
import { formatBrazilPhoneInput, normalizeBrazilPhoneForApi } from "@/lib/account/input-format";
import { accountCreditBalance } from "@/lib/billing/account-credit-summary";
import {
  accountInput, AccountCard, AccountPage, AccountWaiting, Chip, creditsText, currentSubscription, dateText, InkCard, Meter, Notice, PersonPhoto, planStatus, planText, useAccount,
} from "./account-kit";
import type { AccountApiResponse, AccountData } from "./account-types";
import { NotificationSenderSettings } from "./notification-sender-settings";
import { useWhatsappRelease, WhatsappReleaseWait } from "./whatsapp-release";

export function AccountConsole() {
  const { account, setAccount, error, refreshing, reload } = useAccount();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  return (
    <AccountPage title="Minha conta" description="Seus dados, sua senha e os avisos que você recebe.">
      {!account ? <AccountWaiting error={error} refreshing={refreshing} onRetry={() => void reload()} /> : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5">
          <div className="min-w-0 max-lg:contents lg:space-y-5">
            {editing
              ? <ProfileEditor account={account} onAccount={setAccount} onReload={() => reload(true)} onClose={(message) => { setEditing(false); setSaved(message ?? null); }} />
              : <ProfileCard account={account} saved={saved} onEdit={() => { setSaved(null); setEditing(true); }} />}
            {/* On the phone the plan comes before the notices. */}
            {account.organization ? <div className="min-w-0 max-lg:order-last"><NotificationSenderSettings /></div> : null}
          </div>
          <div className="min-w-0 max-lg:contents lg:space-y-5">
            {account.organization ? <PlanSummary account={account} /> : (
              <AccountCard title="Sua primeira empresa" description="Escolha o nome da empresa que você quer criar na ConnectyHub." icon={Building2} tone="identidade">
                <Link href="/dashboard/empresa" className="ch-mini ch-mini-primary">Criar minha empresa</Link>
              </AccountCard>
            )}
            <PasswordCard />
          </div>
        </div>
      )}
    </AccountPage>
  );
}

const displayName = (account: AccountData) => account.profile.fullName ?? account.profile.email ?? "Minha conta";

function ProfileCard({ account, saved, onEdit }: { account: AccountData; saved: string | null; onEdit: () => void }) {
  const { profile } = account;
  return (
    <section className="ch-account-card overflow-hidden">
      <div className="ch-account-cover h-20 sm:h-24" aria-hidden="true" />
      <div className="px-4 pb-5 sm:px-6 sm:pb-6">
        <div className="-mt-10 flex items-end justify-between gap-3">
          <PersonPhoto url={profile.avatarUrl} name={displayName(account)} className="size-20 text-2xl sm:size-24 sm:text-3xl" />
          <button type="button" className="ch-mini ch-mini-primary" onClick={onEdit}><Pencil className="size-3.5" aria-hidden="true" />Editar</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 break-words text-xl font-semibold tracking-tight">{displayName(account)}</h2>
          {profile.completion.isPlatformAdmin ? <Chip tone="info">Administrador</Chip>
            : profile.completion.isComplete ? <Chip tone="good"><BadgeCheck className="size-3.5" aria-hidden="true" />Conta verificada</Chip>
              : <Chip tone="warn">Cadastro incompleto</Chip>}
        </div>
        {saved ? <div className="mt-3"><Notice tone="good">{saved}</Notice></div> : null}
        <dl className="mt-4 grid border-t border-slate-100 sm:grid-cols-2 sm:gap-x-8">
          <Fact label="WhatsApp" value={profile.phone ?? "Não informado"} aside={profile.phone ? profile.phoneVerified ? <Chip tone="good">Confirmado</Chip> : <Chip tone="warn">Não confirmado</Chip> : null} />
          <Fact label="E-mail" value={profile.email ?? "Não informado"} />
          <Fact label="Empresa" value={account.organization?.name ?? profile.companyName ?? "Ainda não criada"} />
          <Fact label="CPF/CNPJ" value={profile.cpfPreview ?? "Não informado"} />
          <Fact label="Foto" value={profile.avatarChosen ? "Enviada por você" : profile.avatarUrl ? "Do seu perfil" : "Sem foto"} />
          <Fact label="Na ConnectyHub desde" value={dateText(profile.signupCompletedAt, "Cadastro em andamento")} />
        </dl>
      </div>
    </section>
  );
}

function Fact({ label, value, aside }: { label: string; value: string; aside?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 border-b border-slate-100 py-3">
      <div className="min-w-0">
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="mt-0.5 break-words text-sm font-medium text-slate-900">{value}</dd>
      </div>
      {aside}
    </div>
  );
}

/** One form for everything about the person. A new WhatsApp only takes effect after a message sent from it. */
function ProfileEditor({ account, onAccount, onReload, onClose }: {
  account: AccountData; onAccount: (account: AccountData) => void; onReload: () => Promise<void>; onClose: (message?: string) => void;
}) {
  const { profile } = account;
  const currentCompany = account.organization?.name ?? profile.companyName ?? "";
  const [fullName, setFullName] = useState(profile.fullName ?? "");
  const [company, setCompany] = useState(currentCompany);
  const [email, setEmail] = useState(profile.email ?? "");
  const [phone, setPhone] = useState(formatBrazilPhoneInput(profile.phone ?? profile.phoneNormalized ?? ""));
  const [busy, setBusy] = useState<"save" | "photo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [emailNote, setEmailNote] = useState("");
  const [emailAsked, setEmailAsked] = useState((profile.email ?? "").toLowerCase());

  const phoneNormalized = normalizeBrazilPhoneForApi(phone);
  const currentPhone = profile.phoneNormalized ?? normalizeBrazilPhoneForApi(profile.phone);
  const phoneChanged = phone.trim() !== "" && !(phoneNormalized && phoneNormalized === currentPhone && profile.phoneVerified);
  const canRename = !account.organization || ["owner", "admin"].includes(account.organization.role);
  const flow = useWhatsappRelease(() => {
    void onReload();
    window.setTimeout(() => onClose(`WhatsApp confirmado. ${emailNote}`.trim()), 1800);
  });

  async function saveData() {
    let note = emailNote;
    if (fullName.trim() !== (profile.fullName ?? "") || company.trim() !== currentCompany) {
      const response = await fetch("/api/dashboard/account", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fullName: fullName.trim(), companyName: company.trim() }) });
      const data = (await response.json().catch(() => null)) as AccountApiResponse | null;
      if (!response.ok || !data?.account) throw new Error(data?.error ?? "Não foi possível salvar os dados.");
      onAccount(data.account);
    }
    // Opening WhatsApp again must not send a second confirmation e-mail.
    if (email.trim().toLowerCase() !== emailAsked) {
      const response = await fetch("/api/dashboard/account/security", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "change_email", email: email.trim() }) });
      const data = (await response.json().catch(() => null)) as { message?: string; error?: string; emailChangedImmediately?: boolean } | null;
      if (!response.ok) throw new Error(data?.error ?? "Não foi possível alterar o e-mail.");
      note = data?.message ?? "";
      setEmailAsked(email.trim().toLowerCase());
      if (data?.emailChangedImmediately) await onReload();
    }
    setEmailNote(note);
    return note;
  }

  async function openWhatsapp() {
    setError(null);
    await flow.open(phoneNormalized ?? "", async () => {
      await saveData();
      setWaiting(true);
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (phoneChanged) {
      if (!phoneNormalized) { setError("Confira o número do WhatsApp, com DDD."); return; }
      await openWhatsapp();
      return;
    }
    setBusy("save");
    try {
      const note = await saveData();
      onClose(`Dados salvos. ${note}`.trim());
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Não foi possível salvar os dados.");
    } finally { setBusy(null); }
  }

  async function changePhoto(request: RequestInit) {
    setBusy("photo"); setPhotoNote(null); setError(null);
    try {
      const response = await fetch("/api/account/avatar", request);
      const data = (await response.json().catch(() => null)) as { avatarUrl?: string | null; message?: string; error?: string } | null;
      if (!response.ok || !data) throw new Error(data?.error ?? "Não foi possível trocar a foto.");
      onAccount({ ...account, profile: { ...profile, avatarUrl: data.avatarUrl ?? null, avatarChosen: request.method === "POST" } });
      setPhotoNote(data.message ?? "Foto trocada.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Não foi possível trocar a foto.");
    } finally { setBusy(null); }
  }

  function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const body = new FormData();
    body.set("avatar", file);
    void changePhoto({ method: "POST", body });
  }

  if (waiting) return (
    <AccountCard title="Confirme o novo WhatsApp" description={`Envie a mensagem pelo ${phone}. Até ela chegar, o número antigo continua valendo.`} className="[&>div:last-child]:max-w-md">
      <WhatsappReleaseWait flow={flow} doneText="Novo WhatsApp confirmado!" onOpen={() => void openWhatsapp()} />
      {flow.released ? null : <button type="button" className="ch-mini mt-4" onClick={() => onClose("O WhatsApp continua o mesmo.")}>Desistir da troca</button>}
    </AccountCard>
  );

  const working = busy !== null || flow.working;
  return (
    <AccountCard title="Editar minha conta" description="Altere o que precisar e salve uma vez só.">
      <form onSubmit={submit} className="space-y-5">
        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-slate-50 p-4">
          <PersonPhoto url={profile.avatarUrl} name={displayName(account)} className="size-16 text-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap gap-2">
              <label className="ch-mini cursor-pointer" aria-disabled={working}>
                {busy === "photo" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Camera className="size-3.5" aria-hidden="true" />}Trocar foto
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={working} onChange={pickPhoto} />
              </label>
              {profile.avatarChosen && profile.phoneVerified ? <button type="button" className="ch-mini" disabled={working} onClick={() => void changePhoto({ method: "DELETE" })}>Usar a do WhatsApp</button> : null}
            </div>
            <p className="text-xs leading-5 text-slate-500">{photoNote ?? (profile.avatarChosen ? "Esta foto foi enviada por você e não muda sozinha." : "A foto do seu WhatsApp é conferida todos os dias.")}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome completo"><input className={accountInput} required minLength={3} maxLength={120} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} /></Field>
          <Field label="Empresa" hint={canRename ? undefined : "Só o titular da empresa altera este nome."}><input className={accountInput} maxLength={120} autoComplete="organization" disabled={!canRename} value={company} onChange={(event) => setCompany(event.target.value)} /></Field>
          <Field label="WhatsApp" hint={phoneChanged ? "Ao salvar, o WhatsApp abre para você confirmar este número." : undefined}><input className={accountInput} inputMode="tel" autoComplete="tel-national" placeholder="(47) 99999-9999" value={phone} onChange={(event) => { setPhone(formatBrazilPhoneInput(event.target.value)); flow.setError(null); }} /></Field>
          <Field label="E-mail" hint={email.trim().toLowerCase() !== (profile.email ?? "").toLowerCase() ? "Vamos enviar uma confirmação para o novo e-mail." : undefined}><input className={accountInput} type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
          <Field label="CPF/CNPJ" hint="Para corrigir o documento, fale com o suporte."><input className={accountInput} disabled value={profile.cpfPreview ?? "Não informado"} /></Field>
        </div>
        {error ?? flow.error ? <Notice tone="bad">{error ?? flow.error}</Notice> : null}
        <div className="flex flex-wrap gap-2">
          <button className="ch-mini ch-mini-primary" disabled={working}>{working && busy !== "photo" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}{phoneChanged ? "Salvar e confirmar WhatsApp" : "Salvar"}</button>
          <button type="button" className="ch-mini" disabled={working} onClick={() => onClose()}>Cancelar</button>
        </div>
      </form>
    </AccountCard>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs leading-5 text-slate-500">{hint}</span> : null}
    </label>
  );
}

function PlanSummary({ account }: { account: AccountData }) {
  const subscription = currentSubscription(account), status = planStatus(account);
  const balance = accountCreditBalance(account.wallet.balanceCredits, account.wallet.reservedCredits, account.usageSummary.referenceCredits ?? account.billingAccess.includedCredits);
  return (
    <InkCard>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="ch-ink-muted text-xs">Seu plano</p>
          <p className="mt-0.5 truncate text-xl font-semibold tracking-tight">{subscription?.planName ?? planText(account.organization?.planCode)}</p>
        </div>
        <Chip tone={status.tone}>{status.label}</Chip>
      </div>
      <p className="ch-ink-muted mt-6 text-xs">Créditos de IA disponíveis</p>
      <p className="mt-0.5 text-3xl font-semibold tabular-nums tracking-tight">{creditsText(balance.available)}</p>
      {balance.remainingPercent !== null ? <div className="mt-3"><Meter tone="light" value={balance.remainingPercent} label="Saldo restante de créditos" /></div> : null}
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/dashboard/planos" className="ch-ink-button">Plano e faturas<ArrowRight className="size-3.5" aria-hidden="true" /></Link>
        <Link href="/dashboard/creditos" className="ch-ink-button">Saldo e consumo</Link>
      </div>
    </InkCard>
  );
}

function PasswordCard() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "good" | "bad"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget), password = String(values.get("password") ?? "");
    if (password !== values.get("confirm")) { setNotice({ tone: "bad", text: "As duas senhas precisam ser iguais." }); return; }
    setBusy(true); setNotice(null);
    try {
      const response = await fetch("/api/dashboard/account/security", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "change_password", password }) });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(data?.error ?? "Não foi possível alterar a senha.");
      setOpen(false);
      setNotice({ tone: "good", text: "Senha alterada." });
    } catch (problem) {
      setNotice({ tone: "bad", text: problem instanceof Error ? problem.message : "Não foi possível alterar a senha." });
    } finally { setBusy(false); }
  }

  return (
    <AccountCard title="Senha de acesso" description="Use uma senha que só você conheça." icon={ShieldCheck} tone="identidade">
      {open ? (
        <form className="space-y-4" onSubmit={submit}>
          <Field label="Nova senha"><input name="password" type="password" required minLength={6} maxLength={128} autoComplete="new-password" className={accountInput} /></Field>
          <Field label="Repita a nova senha"><input name="confirm" type="password" required minLength={6} maxLength={128} autoComplete="new-password" className={accountInput} /></Field>
          <div className="flex flex-wrap gap-2">
            <button className="ch-mini ch-mini-primary" disabled={busy}>{busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}Salvar senha</button>
            <button type="button" className="ch-mini" disabled={busy} onClick={() => { setOpen(false); setNotice(null); }}>Cancelar</button>
          </div>
        </form>
      ) : <button type="button" className="ch-mini" onClick={() => { setOpen(true); setNotice(null); }}><KeyRound className="size-3.5" aria-hidden="true" />Alterar senha</button>}
      {notice ? <div className="mt-4"><Notice tone={notice.tone}>{notice.text}</Notice></div> : null}
    </AccountCard>
  );
}
