"use client";
import {
  googleTools,
  googlePath,
  type GoogleTool,
} from "@/lib/voice-pilot/locations";
import {
  readinessQuestion,
  readinessWindow,
  ready,
} from "@/lib/voice-pilot/readiness";
import { next } from "@/lib/voice-pilot/control";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  PhoneIncoming,
  PhoneOutgoing,
  ListOrdered,
  RefreshCw,
} from "lucide-react";
import {
  GoogleDriveIcon,
  GoogleContactsIcon,
} from "@/components/brand/google-pilot";
import {
  GoogleMeetIcon,
  GoogleCalendarIcon,
} from "@/components/brand/google-workspace";
import type { Pilot, Purpose } from "@/lib/voice-pilot/control";
import type { meeting, previewContact } from "@/lib/voice-pilot/google";
import { chooseDocument } from "./voice-picker";
import styles from "./voice-pilot.module.css";
type Connection = { product: string; account: string };
type Call = {
  at: string;
  ending: string;
  result: string;
  inbound: boolean;
  video: boolean;
  seconds: number | null;
  id: string;
};
type Booking = {
  id: string;
  starts_at: string;
  lead?: { display_name: string };
};
type Queue = { state: Pilot; revision: number };
type Lead = { id: string; display_name: string };
type FileRef = { name: string; id: string };
const tabs = [
  ["calls", "Atividade", Activity],
  ["queue", "Retornos e SDR", ListOrdered],
  ["contacts", "Contatos", GoogleContactsIcon],
  ["drive", "Drive", GoogleDriveIcon],
  ["meet", "Pós-reunião", GoogleMeetIcon],
] as const;
type Tab = (typeof tabs)[number][0];
const purpose = {
  return: "Retorno",
  support: "Suporte",
  sdr: "SDR",
  demo: "Demonstração",
  inbound: "Recebida",
};
const status: Record<string, string> = {
  busy: "Ocupado",
  missed: "Perdida",
  answered: "Atendida",
  rejected: "Recusada",
  ended: "Finalizada",
  failed: "Falhou",
  answered_elsewhere: "Atendida em outro aparelho",
  cancelled: "Cancelada",
  offered: "Chamando",
};
const local = (date: string | number) =>
  new Date(date).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
type Line = { id: string; label: string };
async function requestPilot<T>(org: string, body: object): Promise<T> {
  const r = await fetch("/api/dashboard/voice-pilot", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-company": org },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error ?? "Piloto indisponível.");
  return data;
}
export function VoicePilot({
  admin = false,
  tool,
  company,
  org,
}: {
  admin?: boolean;
  tool?: GoogleTool;
  company: string;
  org: string;
}) {
  const post = useCallback(
    <T,>(body: object) => requestPilot<T>(org, body),
    [org],
  );
  const [pickerReady, setPickerReady] = useState(false);
  const [lines, setLines] = useState<Line[] | null>(null),
    [line, setLine] = useState("");
  const [history, setHistory] = useState<{ id: string; calls: Call[] } | null>(
    null,
  );
  const [tab, setTab] = useState<Tab>(tool ?? "calls"),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const calls = history?.id === line ? history.calls : [];
  const [auto, setAuto] = useState(true),
    [filter, setFilter] = useState("");
  const [links, setLinks] = useState<Connection[]>([]),
    [bookings, setBookings] = useState<Booking[]>([]);
  const [people, setPeople] = useState<ReturnType<typeof previewContact>[]>([]),
    [checked, setChecked] = useState<string[]>([]);
  const [lead, setLead] = useState(""),
    [leads, setLeads] = useState<Lead[]>([]),
    [query, setQuery] = useState("");
  const [files, setFiles] = useState<FileRef[]>([]),
    [cursor, setCursor] = useState("");
  const [booking, setBooking] = useState(""),
    [record, setRecord] = useState<Awaited<ReturnType<typeof meeting>>>();
  const [presence, setPresence] = useState("unknown"),
    [note, setNote] = useState("");
  const [canReview, setCanReview] = useState(false);
  const [linked, setLinked] = useState<{
    lead: string;
    files: FileRef[];
  } | null>(null);
  const [queue, setQueue] = useState<Queue>(),
    [kind, setKind] = useState<Purpose>("return"),
    [due, setDue] = useState(""),
    [consent, setConsent] = useState(false);
  const account = links.find((c) => c.product === tab)?.account;
  const s = queue?.state;
  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Falha na operação.");
    } finally {
      setBusy(false);
    }
  }, []);
  const load = useCallback(async () => {
    const data = await post<{
      connections: Connection[];
      bookings: Booking[];
      lines: Line[];
      pickerReady: boolean;
    }>({ action: "status" });
    setPickerReady(data.pickerReady);
    setLinks(data.connections);
    setBookings(data.bookings);
    setLines(data.lines);
    setLine((old) =>
      data.lines.some((l) => l.id === old) ? old : (data.lines[0]?.id ?? ""),
    );
  }, [post]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("google");
    const id = setTimeout(() => {
      if (!tool && (q === "meet" || q === "drive" || q === "contacts"))
        return window.location.replace(googlePath(q, admin));
      void run(async () => {
        await load();
        const requested = new URLSearchParams(location.search).get("lead");
        if (tool === "drive" && requested) {
          const r = await post<{ leads: Lead[] }>({
            action: "leads",
            lead: requested,
          });
          setLeads(r.leads);
          setLead(requested);
        }
        if (q === "error")
          setNotice(
            "O Google não autorizou a conexão. Confira a conta e as permissões.",
          );
      });
    }, 0);
    return () => clearTimeout(id);
  }, [run, load, tool, admin, post]);
  const refresh = useCallback(async () => {
    if (!line) return;
    const r = await post<{ calls: Call[] }>({ action: "calls", line });
    setHistory({ calls: r.calls, id: line });
  }, [post, line]);
  useEffect(() => {
    if (tab !== "calls" || !line) return;
    let pending = false;
    const tick = async () => {
      if (document.hidden || pending) return;
      pending = true;
      try {
        await refresh();
      } catch {
        setNotice("Histórico indisponível. Confira a conexão da linha.");
      } finally {
        pending = false;
      }
    };
    const id = setTimeout(tick, 0);
    const timer = auto ? setInterval(tick, 15000) : undefined;
    return () => {
      clearTimeout(id);
      clearInterval(timer);
    };
  }, [auto, tab, refresh, line]);
  const command = (action: string, extra: object = {}) =>
    run(async () => {
      setQueue(
        await post<Queue>({
          action: "rehearsal",
          command: { kind: action, revision: queue?.revision ?? 0, ...extra },
        }),
      );
      if (action === "add" || action === "busy" || action === "video")
        setConsent(false);
      if (action === "busy" || action === "video")
        setNotice(
          "Prévia sem envio · Estamos em outra ligação. Podemos retornar por voz assim que terminarmos? Retorno aceito no ensaio.",
        );
    });
  const search = (
    <div className={styles.row}>
      <input
        placeholder="Nome do lead"
        aria-label="Nome do lead"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setLead("");
          setLeads([]);
        }}
      />
      <button
        disabled={query.trim().length < 2}
        onClick={() =>
          run(async () => {
            const r = await post<{ leads: Lead[] }>({
              action: "leads",
              search: query,
            });
            setLeads(r.leads);
            if (!r.leads.length) setNotice("Nenhum contato encontrado.");
          })
        }
      >
        Pesquisar
      </button>
      <select
        aria-label="Lead"
        value={lead}
        onChange={(e) => setLead(e.target.value)}
      >
        <option value="">Escolha o contato</option>
        {leads.map((l) => (
          <option key={l.id} value={l.id}>
            {l.display_name} · {l.id.slice(-6)}
          </option>
        ))}
      </select>
    </div>
  );
  const attach = (file: string) =>
    run(async () => {
      const result = await post<{ attached: string }>({
        action: "attach",
        account,
        file,
        lead,
      });
      setLinked(null);
      setNotice("Documento vinculado ao contato · " + result.attached);
    });
  const consult = () =>
    run(async () => {
      const r = await post<{
        record: Awaited<ReturnType<typeof meeting>>;
        canReview: boolean;
        saved: null | { note: string; presence: string };
      }>({ action: "meet", booking, account });
      setRecord(r.record);
      setCanReview(r.canReview);
      setNote(r.saved?.note ?? "");
      setPresence(r.saved?.presence ?? "unknown");
      if (!r.canReview) setNotice("Não há contato associado a esta reserva.");
    });
  const page = (token = "") =>
    run(async () => {
      if (tab === "drive") {
        const r = await post<{ files: FileRef[]; next: string }>({
          action: "files",
          account,
          page: token,
        });
        setFiles(r.files);
        setCursor(r.next);
        if (!r.files.length)
          setNotice("Nenhum documento autorizado. Use o seletor do Drive.");
      } else {
        const r = await post<{ contacts: typeof people; next: string }>({
          action: "contacts",
          account,
          page: token,
        });
        setChecked([]);
        setPeople(r.contacts);
        setCursor(r.next);
        if (!r.contacts.length) setNotice("Nenhum contato nesta página.");
      }
    });
  const clear = () => {
    setLinked(null);
    setNotice("");
    setPeople([]);
    setFiles([]);
    setChecked([]);
    setCursor("");
    setLead("");
    setLeads([]);
    setQuery("");
    setBooking("");
    setRecord(undefined);
    setNote("");
    setPresence("unknown");
    setConsent(false);
  };
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (tab !== "queue") return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0),
      timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [tab]);
  const pending = s ? next(s, now, () => true) : undefined;
  const visible = calls.filter((c) => !filter || filter === c.result);
  return (
    <main className={styles.root}>
      <header className={styles.row}>
        <div className="mr-auto">
          <small>
            {tool ? googleTools[tool].parent : "Atendimento"} · {company}
          </small>
          <h1>{tool ? googleTools[tool].title : "Ligações"}</h1>
        </div>
        <span className={styles.tag}>Beta</span>
        {tool ? (
          <a href={googleTools[tool][admin ? "admin" : "client"]}>
            Voltar para {googleTools[tool].parent}
          </a>
        ) : (
          <a href={admin ? "/admin/operacao/agenda" : "/dashboard/agenda"}>
            <GoogleCalendarIcon size={17} /> Agenda
          </a>
        )}
      </header>
      {!tool && (
        <p>
          Histórico real do WhatsApp e simulação de chamadas. A fila de teste
          não envia mensagens nem faz ligações.
        </p>
      )}
      <div className={styles.grid}>
        <nav aria-label="Seções do piloto">
          {tabs
            .filter(([id]) =>
              tool ? id === tool : id === "queue" || id === "calls",
            )
            .map(([id, label, Icon]) => (
              <button
                key={id}
                disabled={busy}
                aria-current={id === tab ? "page" : undefined}
                onClick={() => {
                  clear();
                  setTab(id);
                  if (id === "queue") void command("read");
                }}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}
        </nav>
        <fieldset disabled={busy}>
          <h2>{tabs.find((t) => t[0] === tab)?.[1]}</h2>
          {notice && (
            <p role="status" className={styles.notice}>
              {notice}
            </p>
          )}
          {tab === "calls" && (
            <>
              {lines?.length === 0 && (
                <p>
                  Conecte uma linha do WhatsApp em Contas conectadas para ver o
                  histórico. Você já pode testar a fila em Retornos e SDR.
                </p>
              )}
              {line && (
                <>
                  {" "}
                  <div className={styles.row}>
                    <select
                      aria-label="Linha do WhatsApp"
                      value={line}
                      onChange={(e) => {
                        setLine(e.target.value);
                        setNotice("");
                        setFilter("");
                      }}
                    >
                      {lines?.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filtrar chamadas"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="">Últimas 30 chamadas</option>
                      {Object.entries(status).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <button onClick={() => setAuto(!auto)}>
                      {auto ? "Pausar atualização" : "Atualizar a cada 15 s"}
                    </button>
                    <button aria-label="Atualizar" onClick={() => run(refresh)}>
                      <RefreshCw size={16} />
                    </button>
                  </div>
                  <div className={styles.list}>
                    {visible.map((c) => (
                      <div key={c.id} className={styles.item}>
                        {c.inbound ? (
                          <PhoneIncoming size={16} color="#048365" />
                        ) : (
                          <PhoneOutgoing size={16} color="#2563eb" />
                        )}
                        <span>
                          {c.ending
                            ? "•••• " + c.ending
                            : "Número indisponível"}{" "}
                          · {c.video ? "Vídeo" : "Voz"}
                        </span>
                        <span>
                          {status[c.result] ?? "A confirmar"} ·{" "}
                          {c.seconds === null
                            ? "Duração indisponível"
                            : c.seconds + "s"}
                        </span>
                        <small>{local(c.at)}</small>
                      </div>
                    ))}
                    {!visible.length && <p>Nenhum registro para exibir.</p>}
                  </div>
                  <p>
                    Histórico da linha selecionada. Os números aparecem com os
                    quatro últimos dígitos.
                  </p>
                </>
              )}
            </>
          )}
          {tab === "queue" && (
            <>
              <p>
                Simule um retorno ou uma ligação de prospecção (SDR). Escolha um
                contato, marque a autorização simulada e clique em Incluir. Na
                hora combinada, simule a pergunta pelo WhatsApp e a resposta do
                contato. A confirmação vale uma vez por até 5 minutos. Sem
                resposta, não há ligação nem débito.
              </p>
              <div className={styles.row}>
                <button onClick={() => command("read")}>Atualizar fila</button>
                {s && (
                  <>
                    <button
                      onClick={() => command(s.paused ? "resume" : "pause")}
                    >
                      {s.paused ? "Liberar ensaio" : "Pausar fila"}
                    </button>
                    <span>
                      {s.spent} / {s.budget} créditos · {s.active?.reserve ?? 0}{" "}
                      reservados
                    </span>
                  </>
                )}
              </div>
              {s && (
                <>
                  {search}
                  <div className={styles.row}>
                    <select
                      aria-label="Motivo"
                      value={kind}
                      onChange={(e) => setKind(e.target.value as Purpose)}
                    >
                      {(["return", "support", "demo", "sdr"] as const).map(
                        (x) => (
                          <option key={x} value={x}>
                            {purpose[x]}
                          </option>
                        ),
                      )}
                    </select>
                    <input
                      aria-label="Horário local, vazio para agora"
                      type="datetime-local"
                      value={due}
                      onChange={(e) => setDue(e.target.value)}
                    />
                    <label>
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />{" "}
                      Simular autorização
                    </label>
                    <button
                      disabled={!lead || !consent}
                      onClick={() =>
                        command("add", {
                          lead,
                          consent,
                          purpose: kind,
                          due: due ? Date.parse(due) : undefined,
                        })
                      }
                    >
                      Incluir
                    </button>
                    {s.active && (
                      <>
                        <button
                          disabled={
                            !lead ||
                            !consent ||
                            s.paused ||
                            lead === s.active.lead
                          }
                          onClick={() => command("busy", { lead, consent })}
                        >
                          Simular outra chamada
                        </button>
                        <button
                          disabled={
                            !lead ||
                            !consent ||
                            s.paused ||
                            lead === s.active.lead
                          }
                          onClick={() => command("video", { lead, consent })}
                        >
                          Simular vídeo recebido
                        </button>
                      </>
                    )}
                  </div>
                  {s.active && (
                    <p>
                      Cada retorno aguarda uma nova confirmação por mensagem,
                      mesmo após desligar.
                    </p>
                  )}
                  {s.uncertain.map((id) => (
                    <div className={styles.item} key={id}>
                      Resultado incerto · {id.slice(-6)}
                      <button onClick={() => command("resolve", { lead: id })}>
                        Marcar como revisado
                      </button>
                    </div>
                  ))}
                  <div className={styles.list}>
                    {s.waiting.map((j) => (
                      <div className={styles.item} key={j.id}>
                        <span>
                          {purpose[j.purpose]} · {j.lead.slice(-6)}
                        </span>
                        <small>{local(j.due)}</small>
                        {j.expires <= now ||
                        (j.asked !== undefined &&
                          j.asked + readinessWindow <= now) ? (
                          <small>
                            Expirou · remova e combine outro horário
                          </small>
                        ) : pending?.id === j.id ? (
                          j.asked === undefined ? (
                            <button
                              onClick={() => command("ask", { lead: j.lead })}
                            >
                              Simular “Posso ligar?”
                            </button>
                          ) : ready(j, now) ? (
                            <strong>Confirmada agora</strong>
                          ) : (
                            <>
                              <span>{readinessQuestion}</span>
                              <button
                                onClick={() =>
                                  command("confirm", { lead: j.lead })
                                }
                              >
                                Simular “Pode ligar”
                              </button>
                              <button
                                onClick={() =>
                                  command("decline", { lead: j.lead })
                                }
                              >
                                Agora não
                              </button>
                            </>
                          )
                        ) : (
                          <small>{j.due > now ? "Agendada" : "Na fila"}</small>
                        )}
                        <button
                          onClick={() => command("resolve", { lead: j.lead })}
                        >
                          Resolvido
                        </button>
                        <button
                          onClick={() => command("block", { lead: j.lead })}
                        >
                          Recusou
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className={styles.row}>
                    {s.active ? (
                      <>
                        <strong>
                          {s.active.lead.slice(-6)} ·{" "}
                          {s.active.answered ? "Em conversa" : "Chamando"}
                        </strong>
                        {!s.active.answered && (
                          <button onClick={() => command("answer")}>
                            Atendeu
                          </button>
                        )}
                        <button onClick={() => command("end")}>Encerrar</button>
                        <button onClick={() => command("unknown")}>
                          Simular queda
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          disabled={!pending || !ready(pending, now)}
                          onClick={() => command("start")}
                        >
                          Simular ligação confirmada
                        </button>
                        <button onClick={() => command("reset")}>
                          Reiniciar ensaio
                        </button>
                      </>
                    )}
                  </div>
                  <p>
                    {s.history.length} tentativas · {s.uncertain.length}{" "}
                    aguardando revisão · {s.blocked.length} recusas
                  </p>
                </>
              )}
            </>
          )}
          {tool && tab !== "calls" && tab !== "queue" && (
            <>
              <div className={styles.row}>
                <strong>{account ?? "Conta Google desconectada"}</strong>
                <button
                  onClick={() =>
                    run(async () => {
                      const r = await post<{ url: string }>({
                        action: "connect",
                        product: tab,
                      });
                      window.location.assign(r.url);
                    })
                  }
                >
                  {account ? "Reconectar" : "Conectar Google"}
                </button>
                {account && (
                  <button
                    onClick={() =>
                      run(async () => {
                        await post({ action: "disconnect", product: tab });
                        clear();
                        await load();
                      })
                    }
                  >
                    Desativar aqui
                  </button>
                )}
              </div>
              {tab === "contacts" && (
                <>
                  <p>
                    Escolha os contatos para trazer ao CRM. Conflitos ficam para
                    revisão. Importar não autoriza ligações.
                  </p>
                  {account && (
                    <>
                      <div className={styles.row}>
                        <button onClick={() => page()}>Ver contatos</button>
                        <button
                          disabled={!checked.length}
                          onClick={() =>
                            run(async () => {
                              const r = await post<{
                                created: number;
                                review: number;
                                refreshed: number;
                              }>({ action: "import", ids: checked, account });
                              setNotice(
                                r.created +
                                  " novos · " +
                                  r.refreshed +
                                  " vínculos atualizados · " +
                                  r.review +
                                  " para revisão",
                              );
                              setChecked([]);
                            })
                          }
                        >
                          Importar seleção ({checked.length})
                        </button>
                      </div>
                      <div className={styles.list}>
                        {people.map((c) => (
                          <label className={styles.item} key={c.id}>
                            <input
                              type="checkbox"
                              disabled={!c.selectable}
                              checked={checked.includes(c.id)}
                              onChange={(e) =>
                                setChecked(
                                  e.target.checked
                                    ? [...checked, c.id]
                                    : checked.filter((id) => id !== c.id),
                                )
                              }
                            />
                            {c.name || c.email}
                            <small>
                              {c.selectable ? c.phone : "Revisar telefones"}
                            </small>
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              {tab === "drive" && (
                <>
                  <p>
                    Vincule um documento externo ao lead. O arquivo fica no
                    Drive, sem cópia ou mudança nas permissões.
                    {!pickerReady &&
                      " O seletor de novos arquivos ainda não está disponível. Aqui você pode consultar os já autorizados."}
                  </p>
                  {account && (
                    <>
                      {search}
                      <div className={styles.row}>
                        {pickerReady && (
                          <button
                            disabled={!lead}
                            onClick={() =>
                              run(async () => {
                                const r = await post<{
                                  picker: Parameters<typeof chooseDocument>[0];
                                }>({ action: "picker", account });
                                await chooseDocument(r.picker, attach);
                              })
                            }
                          >
                            Escolher no Drive
                          </button>
                        )}
                        <button onClick={() => page()}>
                          Arquivos autorizados
                        </button>
                      </div>
                      <div className={styles.row}>
                        <button
                          disabled={!lead}
                          onClick={() =>
                            run(async () => {
                              const r = await post<{ files: FileRef[] }>({
                                action: "linked",
                                account,
                                lead,
                              });
                              setLinked({ lead, files: r.files });
                            })
                          }
                        >
                          Últimos vínculos do contato
                        </button>
                      </div>
                      {linked && linked.lead === lead && (
                        <div className={styles.list}>
                          {!linked.files.length && (
                            <p>Nenhum documento vinculado.</p>
                          )}
                          {linked.files.map((f) => (
                            <a
                              className={styles.item}
                              key={f.id}
                              target="_blank"
                              rel="noreferrer"
                              href={
                                "https://drive.google.com/open?id=" +
                                encodeURIComponent(f.id)
                              }
                            >
                              {f.name}
                            </a>
                          ))}
                        </div>
                      )}
                      <div className={styles.list}>
                        {files.map((f) => (
                          <div className={styles.item} key={f.id}>
                            {f.name}
                            <button
                              disabled={!lead}
                              onClick={() => attach(f.id)}
                            >
                              Vincular
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              {cursor && (
                <button
                  disabled={!!checked.length}
                  onClick={() => page(cursor)}
                >
                  Próxima página
                </button>
              )}
              {tab === "meet" && (
                <>
                  <p>
                    A criação de salas continua na Agenda. Consulte encontros
                    encerrados e confirme a participação no CRM.
                  </p>
                  {account && (
                    <>
                      <div className={styles.row}>
                        <select
                          aria-label="Reunião"
                          value={booking}
                          onChange={(e) => {
                            setBooking(e.target.value);
                            setRecord(undefined);
                            setNote("");
                            setPresence("unknown");
                          }}
                        >
                          <option value="">Escolha a reunião</option>
                          {bookings.map((b) => (
                            <option key={b.id} value={b.id}>
                              {local(b.starts_at)} · {b.lead?.display_name}
                            </option>
                          ))}
                        </select>
                        <button
                          disabled={!booking || !!record}
                          onClick={consult}
                        >
                          Consultar
                        </button>
                      </div>
                      {record?.status === "review" && (
                        <p>
                          Registro indisponível ou ambíguo. Presença a
                          confirmar.
                        </p>
                      )}
                      {record?.status === "found" && (
                        <>
                          <p>
                            {record.total} participantes ·{" "}
                            {record.recordings?.length ?? 0} gravações e{" "}
                            {record.transcripts?.length ?? 0} transcrições
                            acessíveis
                          </p>
                          <div className={styles.list}>
                            {record.participants.map((p, i) => (
                              <div key={i} className={styles.item}>
                                {p.name} · {Math.floor(p.seconds / 60)} min{" "}
                                <small>{p.joined && local(p.joined)}</small>
                              </div>
                            ))}
                          </div>
                          {[
                            ...(record.recordings ?? []),
                            ...(record.transcripts ?? []),
                          ].map(
                            (url, i) =>
                              url &&
                              /^https:\/\/(docs|drive)\.google\.com\//.test(
                                url,
                              ) && (
                                <a
                                  key={i}
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Abrir material {i + 1}
                                </a>
                              ),
                          )}
                        </>
                      )}
                      {booking && record && canReview && (
                        <>
                          <textarea
                            maxLength={1600}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Resumo revisado e próximo passo"
                            aria-label="Ata"
                          />
                          <div className={styles.row}>
                            <select
                              aria-label="Presença"
                              value={presence}
                              onChange={(e) => setPresence(e.target.value)}
                            >
                              <option value="unknown">A confirmar</option>
                              <option value="confirmed">
                                Presença confirmada
                              </option>
                              <option value="absent">
                                Ausência confirmada
                              </option>
                            </select>
                            <button
                              onClick={() =>
                                run(async () => {
                                  await post({
                                    action: "review",
                                    account,
                                    booking,
                                    presence,
                                    note,
                                  });
                                  setNotice("Revisão salva para este contato.");
                                })
                              }
                            >
                              Salvar revisão
                            </button>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </fieldset>
      </div>
    </main>
  );
}
