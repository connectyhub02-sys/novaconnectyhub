import Link from "next/link";

import { allowEdgeIp, blockEdgeIp, removeEdgeAllow, unblockEdgeIp } from "@/lib/security/edge-guard-actions";
import type { EdgeKind } from "@/lib/security/edge-traffic";
import type { EdgeBlockRow, EdgeGuardState, EdgeIpRow, EdgeSummary } from "@/lib/security/edge-traffic-view";
import { edgeKinds, isActiveBlock } from "@/lib/security/edge-traffic-view";

const kindLabel: Record<EdgeKind, string> = {
  pessoa: "Pessoas",
  robo_conhecido: "Robôs de busca e redes",
  servidor: "Servidores de nuvem",
  automacao: "Ferramentas automáticas",
  ataque: "Ataques e varreduras",
};
const kindSingle: Record<EdgeKind, string> = {
  pessoa: "Pessoa", robo_conhecido: "Robô conhecido", servidor: "Servidor", automacao: "Automação", ataque: "Ataque",
};
const kindHint: Record<EdgeKind, string> = {
  pessoa: "Navegador comum, em internet de casa ou celular",
  robo_conhecido: "Google, Bing, Facebook, Instagram e prévias de link, confirmados pela rede de origem",
  servidor: "Vem de empresa de nuvem ou hospedagem: quase sempre robô",
  automacao: "Scripts e ferramentas (curl, python, scanners) ou robô fingindo ser outro",
  ataque: "Procurou arquivos de senha, WordPress, Exchange, roteador e outras falhas",
};
const kindClass: Record<EdgeKind, string> = {
  pessoa: "bg-emerald-50 text-emerald-700",
  robo_conhecido: "bg-sky-50 text-sky-700",
  servidor: "bg-slate-100 text-slate-700",
  automacao: "bg-amber-50 text-amber-700",
  ataque: "bg-rose-50 text-rose-700",
};

const number = new Intl.NumberFormat("pt-BR");
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const hourFormat = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", timeZone: "America/Sao_Paulo" });
const formatDate = (value: string | null) => (value ? dateTime.format(new Date(value)) : "—");
const countryName = new Intl.DisplayNames(["pt-BR"], { type: "region" });
function country(code: string | null) {
  if (!code || code === "??") return "Não identificado";
  try { return countryName.of(code) ?? code; } catch { return code; }
}
function ago(value: string | null, now: number) {
  if (!value) return null;
  const seconds = Math.max(0, Math.round((now - Date.parse(value)) / 1000));
  return seconds < 90 ? `${seconds} s` : seconds < 5400 ? `${Math.round(seconds / 60)} min` : `${Math.round(seconds / 3600)} h`;
}
function blockUntil(block: EdgeBlockRow) {
  return block.expires_at ? `até ${formatDate(block.expires_at)}` : "permanente";
}

type Props = {
  hours: number;
  kind: EdgeKind | "bloqueados" | null;
  summary: EdgeSummary;
  ips: EdgeIpRow[];
  activeBlocks: EdgeBlockRow[];
  allowlist: Array<{ ip: string; label: string; created_at: string }>;
  state: EdgeGuardState | null;
  unavailable: boolean;
  now: number;
  file: { ip: string; profile: EdgeIpRow | null; minutes: Array<{ bucket: string; kind: EdgeKind; requests: number; attack_hits: number; errors: number; login_posts: number; hosts: string[]; sample_paths: string[] }>; blocks: EdgeBlockRow[] } | null;
};

const basePath = "/admin/seguranca";

export function EdgeSecurityConsole(props: Props) {
  const href = (patch: Record<string, string | null>) => {
    const params = new URLSearchParams();
    const merged = { h: String(props.hours), k: props.kind, ...patch };
    for (const [key, value] of Object.entries(merged)) if (value && !(key === "h" && value === "24")) params.set(key, value);
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };
  const byKind = new Map(props.summary.kinds.map(item => [item.kind, item]));
  const total = props.summary.kinds.reduce((sum, item) => sum + Number(item.requests), 0);
  const blocked = new Set(props.activeBlocks.map(block => block.ip));
  const firewallAge = props.state?.firewall_synced_at ? props.now - Date.parse(props.state.firewall_synced_at) : null;
  const firewallOk = firewallAge !== null && firewallAge < 3 * 60_000;
  const collectorAge = props.state?.collected_at ? props.now - Date.parse(props.state.collected_at) : null;
  const collectorOk = collectorAge !== null && collectorAge < 5 * 60_000;
  const maxHour = Math.max(1, ...props.summary.hours.map(hour => Number(hour.pessoa) + Number(hour.robos) + Number(hour.ataque)));

  return (
    <div className="grid gap-4">
      <section className="ch-panel rounded-xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Segurança do tráfego</h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">
              Todo pedido que chega ao servidor, de qualquer lugar: o site, as lojas, o login e quem bate direto no IP. Cada IP é separado em pessoa, robô conhecido,
              servidor de nuvem, ferramenta automática ou ataque. Quem procura falhas é bloqueado sozinho no firewall; aqui você vê, bloqueia e libera.
            </p>
          </div>
          <div className="flex gap-2 text-sm">
            {[24, 168, 720].map(hours => (
              <Link key={hours} href={href({ h: String(hours) })} className={`rounded-lg border px-3 py-1.5 ${props.hours === hours ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"}`}>
                {hours === 24 ? "24 horas" : hours === 168 ? "7 dias" : "30 dias"}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <span className={`ch-badge ${firewallOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
            {firewallOk ? `Firewall ativo · sincronizado há ${ago(props.state?.firewall_synced_at ?? null, props.now)}` : "Firewall sem sincronizar"}
          </span>
          <span className={`ch-badge ${collectorOk ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
            {collectorOk ? `Coleta em dia · última há ${ago(props.state?.collected_at ?? null, props.now)}` : "Coleta atrasada ou ainda não começou"}
          </span>
          <span className="text-slate-600">{number.format(props.activeBlocks.length)} IPs bloqueados agora</span>
          {props.state?.firewall_dropped_packets != null ? (
            <span className="text-slate-600">{number.format(props.state.firewall_dropped_packets)} pacotes barrados de IPs bloqueados · {number.format(props.state.firewall_flood_dropped_packets ?? 0)} por excesso de conexões</span>
          ) : null}
        </div>
        {props.unavailable ? <p className="mt-3 text-sm text-rose-700">Não foi possível carregar os dados agora.</p> : null}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {edgeKinds.map(kind => {
          const item = byKind.get(kind);
          return (
            <Link key={kind} href={href({ k: props.kind === kind ? null : kind, ip: null })} title={kindHint[kind]}
              className={`ch-panel rounded-xl border p-3 ${props.kind === kind ? "border-blue-600 bg-blue-50" : "border-slate-200"}`}>
              <span className={`ch-badge ${kindClass[kind]}`}>{kindLabel[kind]}</span>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{number.format(Number(item?.requests ?? 0))}</p>
              <p className="text-xs text-slate-500">pedidos · {number.format(Number(item?.ips ?? 0))} IPs{total ? ` · ${Math.round((Number(item?.requests ?? 0) / total) * 100)}%` : ""}</p>
            </Link>
          );
        })}
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="ch-panel rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-900">Pedidos por hora</h2>
          <div className="mt-1 flex gap-3 text-xs text-slate-600">
            <span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-blue-600" />Pessoas</span>
            <span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-slate-400" />Robôs e automação</span>
            <span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-rose-500" />Ataques</span>
          </div>
          {props.summary.hours.length === 0 ? <p className="mt-3 text-sm text-slate-600">Ainda sem dados. A coleta começa a contar a partir de agora.</p> : (
            <div className="mt-3 flex h-36 items-end gap-px overflow-x-auto" role="img" aria-label="Pedidos por hora, separados em pessoas, robôs e ataques">
              {props.summary.hours.slice(-72).map(hour => {
                const parts = [["bg-rose-500", Number(hour.ataque)], ["bg-slate-400", Number(hour.robos)], ["bg-blue-600", Number(hour.pessoa)]] as const;
                return (
                  <div key={hour.hour} className="flex h-full min-w-2 flex-1 flex-col justify-end" title={`${formatDate(hour.hour)}: ${hour.pessoa} de pessoas, ${hour.robos} de robôs, ${hour.ataque} de ataques`}>
                    {parts.map(([color, value]) => value > 0 ? <div key={color} className={color} style={{ height: `${(value / maxHour) * 100}%` }} /> : null)}
                  </div>
                );
              })}
            </div>
          )}
          {props.summary.hours.length ? (
            <div className="mt-1 flex justify-between text-[11px] text-slate-500">
              <span>{hourFormat.format(new Date(props.summary.hours.slice(-72)[0].hour))}h</span>
              <span>agora</span>
            </div>
          ) : null}
        </section>

        <section className="ch-panel rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-900">Caminhos que os ataques procuraram</h2>
          {props.summary.attack_paths.length === 0 ? <p className="mt-2 text-sm text-slate-600">Nenhuma varredura no período.</p> : (
            <ul className="mt-2 grid gap-1 text-sm">
              {props.summary.attack_paths.map(item => (
                <li key={item.path} className="flex justify-between gap-3">
                  <code className="truncate text-slate-800" title={item.path}>{item.path}</code>
                  <span className="shrink-0 text-slate-500">{item.ips} {item.ips === 1 ? "IP" : "IPs"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="ch-panel overflow-x-auto rounded-xl border border-slate-200 p-4">
        <h2 className="text-sm font-semibold text-slate-900">De onde vem o tráfego</h2>
        <table className="mt-2 w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr><th className="py-1 font-medium">País</th><th className="font-medium">Pedidos</th><th className="font-medium">Pessoas</th><th className="font-medium">Robôs</th><th className="font-medium">Ataques</th><th className="font-medium">IPs</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {props.summary.countries.map(item => (
              <tr key={item.country}>
                <td className="py-1.5 text-slate-900">{country(item.country)}</td>
                <td>{number.format(Number(item.requests))}</td>
                <td className="text-slate-700">{number.format(Number(item.people ?? 0))}</td>
                <td className="text-slate-700">{number.format(Number(item.robots ?? 0))}</td>
                <td className={Number(item.attacks ?? 0) > 0 ? "text-rose-700" : "text-slate-700"}>{number.format(Number(item.attacks ?? 0))}</td>
                <td className="text-slate-700">{number.format(Number(item.ips))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className={`grid gap-4 ${props.file ? "lg:grid-cols-[minmax(0,1fr)_440px]" : ""}`}>
        <section className="ch-panel overflow-hidden rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
            <h2 className="mr-auto text-sm font-semibold text-slate-900">
              {props.kind === "bloqueados" ? "IPs bloqueados agora" : props.kind ? kindLabel[props.kind] : "Todos os IPs"} <span className="font-normal text-slate-500">(últimos 200)</span>
            </h2>
            <Link href={href({ k: null, ip: null })} className={`rounded-lg border px-2.5 py-1 text-xs ${!props.kind ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"}`}>Todos</Link>
            <Link href={href({ k: "bloqueados", ip: null })} className={`rounded-lg border px-2.5 py-1 text-xs ${props.kind === "bloqueados" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"}`}>Bloqueados {props.activeBlocks.length}</Link>
          </div>
          {props.ips.length === 0 ? <p className="p-6 text-sm text-slate-600">Nenhum IP neste filtro no período.</p> : (
            <ul className="divide-y divide-slate-100">
              {props.ips.map(row => (
                <li key={row.ip}>
                  <Link href={href({ ip: row.ip })} aria-current={props.file?.ip === row.ip ? "true" : undefined}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 hover:bg-slate-50 aria-[current=true]:bg-blue-50">
                    <code className="min-w-36 text-sm font-medium text-slate-900">{row.ip}</code>
                    <span className={`ch-badge ${kindClass[row.kind]}`}>{kindSingle[row.kind]}</span>
                    {blocked.has(row.ip) ? <span className="ch-badge bg-rose-600 text-white">Bloqueado</span> : null}
                    <span className="text-sm text-slate-600">{[row.city, country(row.country)].filter(Boolean).join(" / ")}</span>
                    <span className="max-w-64 truncate text-sm text-slate-600" title={row.network_org ?? ""}>{row.network_org ?? "Rede desconhecida"}</span>
                    <span className="text-sm text-slate-600">{number.format(row.requests_total)} pedidos</span>
                    <span className="ml-auto text-xs text-slate-500">{formatDate(row.last_seen_at || null)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {props.file ? <IpFile file={props.file} blocked={blocked.has(props.file.ip)} allowed={props.allowlist.some(item => item.ip === props.file?.ip)} closeHref={href({ ip: null })} now={props.now} /> : null}
      </div>

      <section className="ch-panel rounded-xl border border-slate-200 p-4">
        <h2 className="text-sm font-semibold text-slate-900">IPs sempre liberados</h2>
        <p className="mt-1 text-sm text-slate-600">Nunca são bloqueados, nem automaticamente. Use para o seu escritório, parceiros e serviços que mandam muitos pedidos.</p>
        <ul className="mt-2 grid gap-1 text-sm">
          {props.allowlist.map(item => (
            <li key={item.ip} className="flex flex-wrap items-center gap-3">
              <code className="min-w-36 text-slate-900">{item.ip}</code>
              <span className="text-slate-600">{item.label}</span>
              <form action={removeEdgeAllow} className="ml-auto">
                <input type="hidden" name="ip" value={item.ip} />
                <button className="text-xs text-blue-700 underline">Tirar da lista</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={allowEdgeIp} className="mt-3 flex flex-wrap gap-2">
          <input name="ip" required placeholder="IP ou faixa (ex.: 200.1.2.0/24)" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          <input name="label" placeholder="De quem é" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          <button className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white">Liberar sempre</button>
        </form>
      </section>
    </div>
  );
}

function IpFile({ file, blocked, allowed, closeHref, now }: { file: NonNullable<Props["file"]>; blocked: boolean; allowed: boolean; closeHref: string; now: number }) {
  const profile = file.profile;
  const active = file.blocks.find(block => isActiveBlock(block, now));
  return (
    <aside className="ch-panel grid content-start gap-3 rounded-xl border border-slate-200 p-4" aria-label="Ficha do IP">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Ficha do IP</h2>
          <p className="text-sm text-slate-600"><code>{file.ip}</code>{profile ? <> · <span className={`ch-badge ${kindClass[profile.kind]}`}>{kindSingle[profile.kind]}</span></> : null}</p>
        </div>
        <Link href={closeHref} className="rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-700">Fechar</Link>
      </div>
      {profile ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-slate-500">Local</dt><dd>{[profile.city, country(profile.country)].filter(Boolean).join(" / ")}</dd>
          <dt className="text-slate-500">Rede</dt><dd className="break-words">{profile.network_org ?? "Desconhecida"}</dd>
          <dt className="text-slate-500">Navegador</dt><dd className="break-words text-xs">{profile.user_agent || "Nenhum (script)"}</dd>
          <dt className="text-slate-500">Primeira vez</dt><dd>{formatDate(profile.first_seen_at)}</dd>
          <dt className="text-slate-500">Última vez</dt><dd>{formatDate(profile.last_seen_at)}</dd>
          <dt className="text-slate-500">Pedidos</dt><dd>{number.format(profile.requests_total)}{profile.attack_hits_total ? ` · ${number.format(profile.attack_hits_total)} de ataque` : ""}</dd>
        </dl>
      ) : <p className="text-sm text-slate-600">Sem tráfego registrado deste IP.</p>}
      {profile?.last_attack_paths.length ? (
        <div>
          <h3 className="text-sm font-semibold text-rose-700">O que tentou acessar</h3>
          <ul className="mt-1 grid gap-0.5 text-xs">{profile.last_attack_paths.map(path => <li key={path}><code className="break-all">{path}</code></li>)}</ul>
        </div>
      ) : null}
      {profile?.last_paths.length ? (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Últimas páginas</h3>
          <ul className="mt-1 grid gap-0.5 text-xs text-slate-700">{profile.last_paths.map(path => <li key={path}><code className="break-all">{path}</code></li>)}</ul>
        </div>
      ) : null}

      {allowed ? <p className="rounded-lg bg-blue-50 p-2 text-sm text-blue-800">Este IP está na lista de liberados e nunca é bloqueado.</p> : blocked && active ? (
        <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
          <p><strong>Bloqueado</strong> {blockUntil(active)} ({active.source === "manual" ? "pelo admin" : "automático"}).</p>
          <p className="mt-1">{active.reason}</p>
          <form action={unblockEdgeIp} className="mt-2">
            <input type="hidden" name="ip" value={file.ip} />
            <button className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white">Desbloquear</button>
          </form>
        </div>
      ) : (
        <form action={blockEdgeIp} className="grid gap-2 rounded-lg border border-slate-200 p-3">
          <input type="hidden" name="ip" value={file.ip} />
          <label className="text-sm text-slate-700">Bloquear por
            <select name="hours" defaultValue="24" className="ml-2 rounded-lg border border-slate-300 px-2 py-1 text-sm">
              <option value="1">1 hora</option><option value="24">24 horas</option><option value="720">30 dias</option><option value="0">Para sempre</option>
            </select>
          </label>
          <input name="reason" placeholder="Motivo (opcional)" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          <button className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white">Bloquear este IP</button>
        </form>
      )}
      {!allowed ? (
        <form action={allowEdgeIp} className="flex gap-2">
          <input type="hidden" name="ip" value={file.ip} />
          <input name="label" placeholder="De quem é" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          <button className="rounded-lg border border-blue-600 px-3 py-1.5 text-sm text-blue-700">Liberar sempre</button>
        </form>
      ) : null}

      {file.blocks.length ? (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Histórico de bloqueios</h3>
          <ul className="mt-1 grid gap-1 text-xs text-slate-700">
            {file.blocks.map(block => (
              <li key={block.id}>{formatDate(block.created_at)} · {block.source === "manual" ? "manual" : "automático"} · {blockUntil(block)}{block.lifted_at ? ` · desfeito em ${formatDate(block.lifted_at)}` : ""} — {block.reason}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {file.minutes.length ? (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Minuto a minuto</h3>
          <ul className="mt-1 grid gap-1 text-xs text-slate-700">
            {file.minutes.map(minute => (
              <li key={minute.bucket}>
                {formatDate(minute.bucket)} · {minute.requests} pedidos{minute.attack_hits ? ` · ${minute.attack_hits} de ataque` : ""}{minute.login_posts ? ` · ${minute.login_posts} logins` : ""} · {minute.hosts.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}
