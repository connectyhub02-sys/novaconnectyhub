import Link from "next/link";
import type { SiteVisitorFilter, SiteVisitorJourneyStep, SiteVisitorRow, SiteVisitorTemperature } from "@/lib/tracking/site-visitors-view";
import { describeVisitorOrigin } from "@/lib/tracking/site-visitors-view";

const temperatureLabel: Record<SiteVisitorTemperature, string> = { frio: "Frio", morno: "Morno", quente: "Quente" };
const temperatureHint: Record<SiteVisitorTemperature, string> = {
  frio: "Só navegou",
  morno: "Aceitou avisos, compartilhou localização, mexeu no carrinho ou voltou 3 vezes",
  quente: "Clicou no WhatsApp ou já foi identificado",
};
const temperatureClass: Record<SiteVisitorTemperature, string> = {
  frio: "bg-sky-50 text-sky-700",
  morno: "bg-amber-50 text-amber-700",
  quente: "bg-rose-50 text-rose-700",
};

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const formatDate = (value: string) => dateTime.format(new Date(value));

function VisitorBadge({ row }: { row: SiteVisitorRow }) {
  return row.is_bot
    ? <span className="ch-badge bg-slate-100 text-slate-600">Robô</span>
    : <span className={`ch-badge ${temperatureClass[row.temperature]}`}>{temperatureLabel[row.temperature]}</span>;
}

function visitorName(row: SiteVisitorRow) {
  return `Visitante ${row.visitor_cookie_id.replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase()}`;
}

function place(row: Pick<SiteVisitorRow, "city" | "region" | "country">) {
  return [row.city, row.region, row.country].filter(Boolean).join(" / ") || "Não identificada";
}

function device(row: SiteVisitorRow) {
  const kind = row.device_type === "mobile" ? "Celular" : row.device_type === "tablet" ? "Tablet" : row.device_type ? "Computador" : null;
  return [kind, row.os, row.browser].filter(Boolean).join(" · ") || "—";
}

export function SiteVisitorsConsole(props: {
  basePath: string;
  attendanceHref: string;
  siteLabel: string;
  counts: Record<SiteVisitorFilter, number>;
  visitors: SiteVisitorRow[];
  temperature: SiteVisitorFilter | null;
  unavailable: boolean;
  file: { visitor: SiteVisitorRow; journey: SiteVisitorJourneyStep[]; lead: { display_name: string | null; phone_number: string | null; channel: string | null } | null } | null;
}) {
  const total = props.counts.frio + props.counts.morno + props.counts.quente;
  const filterHref = (temperature: SiteVisitorFilter | null) => temperature ? `${props.basePath}?t=${temperature}` : props.basePath;
  const fileHref = (visitorId: string) => `${props.basePath}?${new URLSearchParams({ ...(props.temperature ? { t: props.temperature } : {}), v: visitorId })}`;

  return (
    <div className="grid gap-4">
      <section className="ch-panel rounded-xl border border-slate-200 p-4">
        <h1 className="text-lg font-semibold text-slate-900">Visitantes da loja</h1>
        <p className="mt-1 text-sm text-slate-600">
          Todo mundo que entrou em {props.siteLabel} nos últimos 30 dias, mesmo sem deixar contato. Cada visitante tem um arquivo com o caminho que fez.
          O clique no WhatsApp indica interesse e marca o visitante como quente. A mensagem com o código vincula a visita à conversa.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={filterHref(null)} className={`rounded-lg border px-3 py-2 text-sm ${props.temperature ? "border-slate-200 text-slate-700" : "border-blue-600 bg-blue-50 text-blue-700"}`}>
            Todos <strong>{total}</strong>
          </Link>
          {(["frio", "morno", "quente"] as const).map((temperature) => (
            <Link key={temperature} href={filterHref(temperature)} title={temperatureHint[temperature]}
              className={`rounded-lg border px-3 py-2 text-sm ${props.temperature === temperature ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"}`}>
              {temperatureLabel[temperature]} <strong>{props.counts[temperature]}</strong>
              <span className="ml-1 hidden text-xs text-slate-500 md:inline">· {temperatureHint[temperature]}</span>
            </Link>
          ))}
          <Link href={filterHref("robo")} title="Servidores de nuvem, robôs de busca e pré-visualizações de link. Ficam fora da contagem."
            className={`rounded-lg border px-3 py-2 text-sm ${props.temperature === "robo" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500"}`}>
            Robôs <strong>{props.counts.robo}</strong>
            <span className="ml-1 hidden text-xs text-slate-500 md:inline">· Fora da contagem</span>
          </Link>
        </div>
      </section>

      <div className={`grid gap-4 ${props.file ? "lg:grid-cols-[minmax(0,1fr)_420px]" : ""}`}>
        <section className="ch-panel overflow-hidden rounded-xl border border-slate-200">
          {props.unavailable ? (
            <p className="p-6 text-sm text-slate-600">Os visitantes não puderam ser carregados agora. Tente de novo em instantes.</p>
          ) : props.visitors.length === 0 ? (
            <p className="p-6 text-sm text-slate-600">Nenhum visitante neste filtro ainda. Os visitantes aparecem aqui a partir das próximas visitas.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {props.visitors.map((row) => (
                <li key={row.visitor_cookie_id}>
                  <Link href={fileHref(row.visitor_cookie_id)} aria-current={props.file?.visitor.visitor_cookie_id === row.visitor_cookie_id ? "true" : undefined}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-slate-50 aria-[current=true]:bg-blue-50">
                    <span className="min-w-40 font-medium text-slate-900">{visitorName(row)}</span>
                    <VisitorBadge row={row} />
                    <span className="text-sm text-slate-600">{place(row)}</span>
                    <span className="text-sm text-slate-600">{describeVisitorOrigin(row)}</span>
                    <span className="text-sm text-slate-600">{row.page_views} {row.page_views === 1 ? "página" : "páginas"} · {row.sessions_count} {row.sessions_count === 1 ? "visita" : "visitas"}</span>
                    <span className="text-xs text-slate-500">
                      {[row.push_granted && "Avisos", row.location_shared && "GPS", row.cart_activity && "Carrinho", row.whatsapp_clicked_at && "Clicou no WhatsApp"].filter(Boolean).join(" · ")}
                    </span>
                    <span className="ml-auto text-xs text-slate-500">{formatDate(row.last_seen_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {props.file ? <VisitorFile attendanceHref={props.attendanceHref} closeHref={filterHref(props.temperature)} file={props.file} /> : null}
      </div>
    </div>
  );
}

function VisitorFile({ file, closeHref, attendanceHref }: { file: NonNullable<Parameters<typeof SiteVisitorsConsole>[0]["file"]>; closeHref: string; attendanceHref: string }) {
  const row = file.visitor;
  const rows: Array<[string, string]> = [
    ...(row.is_bot ? [["Robô", row.bot_reason ?? "Acesso automático"] as [string, string]] : []),
    ["Primeira visita", formatDate(row.first_seen_at)],
    ["Última visita", formatDate(row.last_seen_at)],
    ["Veio de", describeVisitorOrigin(row)],
    ...(row.utm_campaign ? [["Campanha", row.utm_campaign] as [string, string]] : []),
    ["Entrou por", row.landing_page ?? "—"],
    ["Localização aproximada (IP)", place(row)],
    ["Localização exata (GPS)", row.location_shared ? "Compartilhada" : "Não compartilhada"],
    ["Aparelho", device(row)],
    ["Avisos no aparelho", row.push_granted ? "Aceitou" : "Não aceitou"],
    ["Páginas vistas", `${row.page_views} em ${row.sessions_count} ${row.sessions_count === 1 ? "visita" : "visitas"}`],
  ];
  return (
    <aside className="ch-panel rounded-xl border border-slate-200 p-4" aria-label="Arquivo do visitante">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Arquivo do visitante</h2>
          <p className="text-sm text-slate-600">{visitorName(row)} · <VisitorBadge row={row} /></p>
        </div>
        <Link href={closeHref} className="rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-700">Fechar</Link>
      </div>
      {file.lead ? (
        <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
          Este visitante já é o lead <strong>{file.lead.display_name ?? file.lead.phone_number ?? "sem nome"}</strong>. Tudo o que ele fez no site está no arquivo do lead.{" "}
          <Link href={attendanceHref} className="font-medium underline">Abrir Atendimento</Link>
        </p>
      ) : null}
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-slate-500">{label}</dt>
            <dd className="break-words text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-4 text-sm font-semibold text-slate-900">Caminho</h3>
      {file.journey.length === 0 ? (
        <p className="mt-1 text-sm text-slate-600">Sem passos registrados ainda.</p>
      ) : (
        <ol className="mt-2 grid gap-2 border-l border-slate-200 pl-3">
          {file.journey.map((step, index) => (
            <li key={`${step.at}-${index}`} className="text-sm">
              <span className="text-xs text-slate-500">{formatDate(step.at)}</span>
              <p className="text-slate-900">{step.title}{step.detail ? <span className="text-slate-600"> · {step.detail}</span> : null}</p>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
