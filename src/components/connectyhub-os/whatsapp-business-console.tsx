import Link from "next/link";
import { Ban, Building2, MessageSquareText, ShieldCheck, Trash2 } from "lucide-react";
import type { BusinessOverview, OrgNumber } from "@/lib/orkesio/business";
import {
  blockWhatsappContact,
  createQuickReply,
  deleteQuickReply,
  saveBusinessProfileField,
  saveProtectionRegion,
  unblockWhatsappContact,
} from "@/lib/orkesio/business-actions";
import { describeOrkesioRestriction } from "@/lib/orkesio/errors";
import { PageHeader } from "./panel-primitives";
import { StatusChip } from "./ui-kit";

type City = { value: string; label: string; state?: string; state_label?: string };

const states: Array<[string, string]> = [
  ["ac", "Acre"], ["al", "Alagoas"], ["ap", "Amapá"], ["am", "Amazonas"], ["ba", "Bahia"], ["ce", "Ceará"], ["df", "Distrito Federal"],
  ["es", "Espírito Santo"], ["go", "Goiás"], ["ma", "Maranhão"], ["mt", "Mato Grosso"], ["ms", "Mato Grosso do Sul"], ["mg", "Minas Gerais"],
  ["pa", "Pará"], ["pb", "Paraíba"], ["pr", "Paraná"], ["pe", "Pernambuco"], ["pi", "Piauí"], ["rj", "Rio de Janeiro"], ["rn", "Rio Grande do Norte"],
  ["rs", "Rio Grande do Sul"], ["ro", "Rondônia"], ["rr", "Roraima"], ["sc", "Santa Catarina"], ["sp", "São Paulo"], ["se", "Sergipe"], ["to", "Tocantins"],
];

const tabItems = [
  { id: "perfil", label: "Perfil comercial", icon: Building2 },
  { id: "respostas", label: "Respostas rápidas", icon: MessageSquareText },
  { id: "bloqueados", label: "Bloqueados", icon: Ban },
  { id: "protecao", label: "Proteção e limites", icon: ShieldCheck },
];

const input = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const primary = "inline-flex h-10 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700";
const secondary = "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50";
const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const dateTime = (value: string | null) => value
  ? new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })
  : null;

function href(selectedId: string | null, tab: string) {
  const params = new URLSearchParams({ ...(selectedId ? { n: selectedId } : {}), aba: tab });
  return `?${params.toString()}`;
}

function formatContact(jid: string) {
  const [id, server] = jid.split("@");
  if (server === "lid") return "Contato sem número visível";
  const digits = id.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, -4)}-${digits.slice(-4)}`;
  return `+${digits}`;
}

export function WhatsappBusinessConsole(props: {
  admin: boolean;
  numbers: OrgNumber[];
  selectedId: string | null;
  tab: string;
  overview: BusinessOverview | null;
  loadError: string | null;
  cities: City[];
  selectedState: string | null;
  notice: { tone: "success" | "error"; text: string } | null;
}) {
  const { numbers, selectedId, tab, overview } = props;
  const selected = numbers.find((number) => number.id === selectedId) ?? null;

  return (
    <>
      <PageHeader
        eyebrow="Atendimento"
        title="WhatsApp Business"
        description="Perfil comercial, respostas rápidas, contatos bloqueados e proteção do seu número, direto no WhatsApp."
      />

      {numbers.length === 0 ? (
        <section className={card}>
          <p className="text-sm text-slate-600">Nenhum WhatsApp conectado ainda. Conecte seu número em <Link className="font-semibold text-blue-700 underline" href={props.admin ? "/admin/whatsapp/agentes" : "/dashboard/whatsapp"}>Agentes</Link>.</p>
        </section>
      ) : (
        <div className="space-y-4">
          {numbers.length > 1 ? (
            <nav aria-label="Escolher número" className="flex flex-wrap gap-2">
              {numbers.map((number) => (
                <Link key={number.id} href={href(number.id, tab)} aria-current={number.id === selectedId ? "page" : undefined}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold ${number.id === selectedId ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
                  {number.name}{number.connected ? "" : " (desconectado)"}
                </Link>
              ))}
            </nav>
          ) : null}

          {props.notice ? (
            <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${props.notice.tone === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{props.notice.text}</p>
          ) : null}

          {selected?.ban ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
              O WhatsApp baniu este número{selected.ban.until ? ` até ${dateTime(selected.ban.until)}` : ""}. Os agentes estão parados nele.
              {selected.ban.until ? " Depois do prazo, conecte de novo pelo QR Code em Agentes." : " Para recorrer, use o app WhatsApp Business no celular."}
            </p>
          ) : null}

          {overview?.limits?.restriction ? (
            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              {describeOrkesioRestriction(overview.limits.restriction.code, overview.limits.restriction.until)} Os agentes não iniciam conversas novas enquanto isso.
            </p>
          ) : null}

          <nav aria-label="Seções" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
            {tabItems.filter((item) => item.id !== "perfil" || overview?.business !== false).map((item) => {
              const Icon = item.icon;
              const active = item.id === tab;
              return (
                <Link key={item.id} href={href(selectedId, item.id)} aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${active ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                  <Icon size={16} aria-hidden="true" />{item.label}
                </Link>
              );
            })}
          </nav>

          {overview?.business === false ? <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-900">Este número usa o WhatsApp comum. O perfil comercial (descrição, endereço e e-mail) aparece aqui quando o número for do WhatsApp Business.</p> : null}

          {!selected?.connected ? (
            <section className={card}><p className="text-sm text-slate-600">Este número está desconectado. Conecte o WhatsApp em <Link className="font-semibold text-blue-700 underline" href={props.admin ? "/admin/whatsapp/agentes" : "/dashboard/whatsapp"}>Agentes</Link> para ver e editar.</p></section>
          ) : props.loadError || !overview ? (
            <section className={card}><p className="text-sm text-red-700">{props.loadError ?? "Não foi possível carregar."}</p></section>
          ) : tab === "perfil" ? (
            <ProfileTab overview={overview} />
          ) : tab === "respostas" ? (
            <RepliesTab overview={overview} />
          ) : tab === "bloqueados" ? (
            <BlocksTab overview={overview} />
          ) : (
            <ProtectionTab overview={overview} cities={props.cities} selectedState={props.selectedState} />
          )}
        </div>
      )}
    </>
  );
}

function ProfileTab({ overview }: { overview: BusinessOverview }) {
  if (!overview.profile) return <section className={card}><p className="text-sm text-slate-600">{overview.profileError}</p></section>;
  const fields: Array<{ id: "description" | "address" | "email"; label: string; help: string; max: number; multiline?: boolean }> = [
    { id: "description", label: "Descrição", help: "Aparece no perfil do seu WhatsApp para quem abre a conversa.", max: 512, multiline: true },
    { id: "address", label: "Endereço", help: "Endereço da loja ou do atendimento.", max: 256 },
    { id: "email", label: "E-mail", help: "E-mail de contato exibido no perfil.", max: 128 },
  ];
  const hours = overview.profile.businessHours?.days ?? [];
  return (
    <section className={`${card} space-y-5`}>
      <p className="text-sm text-slate-600">Cada campo é salvo sozinho, direto no WhatsApp. Categoria, site e horário são alterados pelo app WhatsApp Business no celular.</p>
      {fields.map((field) => (
        <form key={field.id} action={saveBusinessProfileField} className="grid gap-2">
          <input type="hidden" name="instanceId" value={overview.number.id} />
          <input type="hidden" name="field" value={field.id} />
          <label htmlFor={`profile-${field.id}`} className="text-sm font-semibold text-slate-900">{field.label}</label>
          {field.multiline
            ? <textarea id={`profile-${field.id}`} name="value" rows={3} maxLength={field.max} defaultValue={overview.profile?.[field.id] ?? ""} className={input} />
            : <input id={`profile-${field.id}`} name="value" type={field.id === "email" ? "email" : "text"} maxLength={field.max} defaultValue={overview.profile?.[field.id] ?? ""} className={input} />}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">{field.help}</p>
            <button type="submit" className={primary}>Salvar</button>
          </div>
        </form>
      ))}
      <dl className="grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
        <div><dt className="font-semibold text-slate-900">Categoria</dt><dd className="text-slate-600">{overview.profile.categories.map((item) => item.name).filter(Boolean).join(", ") || "—"}</dd></div>
        <div><dt className="font-semibold text-slate-900">Site</dt><dd className="break-all text-slate-600">{overview.profile.websites.join(", ") || "—"}</dd></div>
        <div><dt className="font-semibold text-slate-900">Horário</dt><dd className="text-slate-600">{hours.length ? `${hours.length} dia(s) configurado(s)` : "—"}</dd></div>
      </dl>
    </section>
  );
}

function RepliesTab({ overview }: { overview: BusinessOverview }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <form action={createQuickReply} className={`${card} grid gap-3 self-start`}>
        <input type="hidden" name="instanceId" value={overview.number.id} />
        <h2 className="text-base font-bold text-slate-900">Nova resposta rápida</h2>
        <label className="grid gap-1 text-sm font-semibold text-slate-900">Atalho
          <input name="shortcut" required maxLength={40} placeholder="horario" className={input} />
        </label>
        <label className="grid gap-1 text-sm font-semibold text-slate-900">Texto
          <textarea name="text" required rows={4} maxLength={4000} placeholder="Atendemos de segunda a sábado, das 9h às 18h." className={input} />
        </label>
        {overview.business && <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="onWhatsapp" defaultChecked className="size-4 accent-blue-600" />
          Criar também no app do celular (WhatsApp Business)
        </label>}
        <button type="submit" className={primary}>Criar resposta</button>
      </form>
      <section className={card}>
        <h2 className="text-base font-bold text-slate-900">Respostas salvas</h2>
        {overview.replies.length === 0 ? <p className="mt-2 text-sm text-slate-600">Nenhuma resposta rápida ainda.</p> : (
          <ul className="mt-3 divide-y divide-slate-100">
            {overview.replies.map((reply) => (
              <li key={reply.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">/{reply.shortcut} {reply.onWhatsapp ? <StatusChip tone="info">No celular</StatusChip> : null}</p>
                  <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-slate-600">{reply.text ?? `(${reply.type})`}</p>
                </div>
                <form action={deleteQuickReply}>
                  <input type="hidden" name="instanceId" value={overview.number.id} />
                  <input type="hidden" name="replyId" value={reply.id} />
                  <button type="submit" className={secondary} aria-label={`Apagar a resposta ${reply.shortcut}`}><Trash2 size={15} aria-hidden="true" />Apagar</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function BlocksTab({ overview }: { overview: BusinessOverview }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <form action={blockWhatsappContact} className={`${card} grid gap-3 self-start`}>
        <input type="hidden" name="instanceId" value={overview.number.id} />
        <h2 className="text-base font-bold text-slate-900">Bloquear contato</h2>
        <p className="text-sm text-slate-600">O contato bloqueado não consegue mais mandar mensagem nem ligar para este número.</p>
        <label className="grid gap-1 text-sm font-semibold text-slate-900">Número com DDD
          <input name="contact" required inputMode="tel" placeholder="(47) 99999-9999" className={input} />
        </label>
        <button type="submit" className={primary}>Bloquear</button>
      </form>
      <section className={card}>
        <h2 className="text-base font-bold text-slate-900">Contatos bloqueados</h2>
        {overview.blocks.length === 0 ? <p className="mt-2 text-sm text-slate-600">Ninguém bloqueado.</p> : (
          <ul className="mt-3 divide-y divide-slate-100">
            {overview.blocks.map((jid) => (
              <li key={jid} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm font-medium text-slate-900">{formatContact(jid)}</span>
                <form action={unblockWhatsappContact}>
                  <input type="hidden" name="instanceId" value={overview.number.id} />
                  <input type="hidden" name="contact" value={jid} />
                  <button type="submit" className={secondary}>Desbloquear</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ProtectionTab({ overview, cities, selectedState }: { overview: BusinessOverview; cities: City[]; selectedState: string | null }) {
  const protection = overview.protection;
  const protectedConnection = protection?.effectiveMode === "internal" || protection?.effectiveMode === "custom";
  const region = [protection?.city, protection?.state?.toUpperCase()].filter(Boolean).join(" / ");
  const limits = overview.limits;
  const until = dateTime(limits?.restriction?.until ?? null);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={`${card} space-y-3`}>
        <h2 className="text-base font-bold text-slate-900">Conexão protegida</h2>
        <p>{protectedConnection
          ? <StatusChip tone="ok">Protegida · Brasil{region ? ` · ${region}` : ""}</StatusChip>
          : <StatusChip tone="warn">Conexão direta</StatusChip>}</p>
        <p className="text-sm text-slate-600">
          Seu número sai para a internet por um endereço brasileiro reservado, o que reduz o risco de bloqueio do WhatsApp.
          Escolher a cidade da sua loja deixa o acesso ainda mais natural.
        </p>
        {protection?.lastTestError ? <p className="text-sm text-amber-800">O último teste da proteção falhou; o WhatsApp segue funcionando pela rota reserva.</p> : null}
        <form method="get" className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <input type="hidden" name="n" value={overview.number.id} />
          <input type="hidden" name="aba" value="protecao" />
          <label className="grid gap-1 text-sm font-semibold text-slate-900">Estado
            <select name="uf" defaultValue={selectedState ?? ""} className={input}>
              <option value="">Qualquer estado</option>
              {states.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button type="submit" className={`${secondary} self-end`}>Ver cidades</button>
        </form>
        <form action={saveProtectionRegion} className="grid gap-2">
          <input type="hidden" name="instanceId" value={overview.number.id} />
          <label className="grid gap-1 text-sm font-semibold text-slate-900">Cidade
            <select name="region" defaultValue={protection?.state && protection.city ? `${protection.state}|${protection.city}` : selectedState ? `${selectedState}|` : ""} className={input}>
              <option value="">Brasil (qualquer cidade)</option>
              {selectedState ? <option value={`${selectedState}|`}>Qualquer cidade do estado</option> : null}
              {cities.map((city) => <option key={`${city.state}-${city.value}`} value={`${city.state ?? selectedState ?? ""}|${city.value}`}>{city.label}{city.state_label ? ` (${city.state_label})` : ""}</option>)}
            </select>
          </label>
          <p className="text-xs text-slate-500">Ao salvar, o número reconecta sozinho em poucos segundos. As conversas não são perdidas.</p>
          <button type="submit" className={primary}>Salvar proteção</button>
        </form>
      </section>
      <section className={`${card} space-y-3`}>
        <h2 className="text-base font-bold text-slate-900">Limites do WhatsApp</h2>
        {limits?.canStartChats === false || limits?.restriction ? (
          <StatusChip tone="error">Novas conversas pausadas{until ? ` até ${until}` : ""}</StatusChip>
        ) : (
          <StatusChip tone="ok">Pode iniciar conversas</StatusChip>
        )}
        {limits?.quota?.total ? (
          <p className="text-sm text-slate-600">Conversas novas neste ciclo: {limits.quota.used ?? 0} de {limits.quota.total}{limits.quota.resetsAt ? `, renova em ${dateTime(limits.quota.resetsAt)}` : ""}.</p>
        ) : null}
        <p className="text-sm text-slate-600">
          O próprio WhatsApp limita quantas conversas novas um número pode começar. Quando o limite chega, os agentes da ConnectyHub
          param de puxar conversa com contatos novos e só respondem quem já fala com você, para proteger o número.
        </p>
      </section>
    </div>
  );
}
