"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import {
  GoogleMeetIcon,
} from "@/components/brand/google-workspace";
import {
  GoogleContactsIcon,
  GoogleDriveIcon,
} from "@/components/brand/google-pilot";
import { GoogleBrandIcon } from "@/components/marketing/brand-icons";
import {
  googleCards,
  googlePath,
  googleTools,
  type GoogleTool,
} from "@/lib/voice-pilot/locations";
import { ClientConnectionCard } from "./client-connection-card";
import {
  CalendarSettings,
  type CalendarResource,
  type CalendarConnection,
} from "./agenda-google";

type Props = { companyId: string; admin: boolean };
type Links = { connections: { product: GoogleTool; account: string }[] };
type Calendar = {
  enabled: boolean;
  resources: CalendarResource[];
  connections: CalendarConnection[];
};
const primary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60";
const secondary =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60";
const tools = {
  drive: {
    icon: GoogleDriveIcon,
    label: "Arquivos do Drive",
    usage:
      "Vincule arquivos aos contatos do CRM. A ConnectyHub só acessa os arquivos autorizados para o aplicativo.",
    open: "Abrir Google Drive",
  },
  contacts: {
    icon: GoogleContactsIcon,
    label: "Contatos para o CRM",
    usage:
      "Escolha quais contatos importar para o CRM e revise os conflitos antes de concluir.",
    open: "Escolher contatos",
  },
  meet: {
    icon: GoogleMeetIcon,
    label: "Presença e resumo",
    usage:
      "Consulte a presença nas reuniões encerradas e registre o resumo e o próximo passo na ficha do contato. Para criar links de novas reuniões, configure o Google Agenda.",
    open: "Abrir Reuniões realizadas",
  },
} as const;

async function request<T>(
  companyId: string,
  calendar: boolean,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const result = await fetch(
    calendar ? "/api/dashboard/agenda/google" : "/api/dashboard/voice-pilot",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-company": companyId },
      body: JSON.stringify(calendar ? { ...body, companyId } : body),
      signal,
      cache: "no-store",
    },
  );
  const data = await result.json().catch(() => null);
  if (!result.ok || !data)
    throw Error(
      data?.error || "Não foi possível consultar a integração nesta empresa.",
    );
  return data;
}
function useConnections<T extends Links | Calendar>(
  companyId: string,
  calendar: boolean,
) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [version, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request<T>(
      companyId,
      calendar,
      { action: "connections" },
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [companyId, calendar, version]);
  function retry() {
    setData(undefined);
    setError("");
    refresh((v) => v + 1);
  }
  return { data, error, retry };
}

function WorkspaceCard({
  title,
  id,
  icon,
  detail,
  account,
  error,
  retry,
  loaded,
  children,
}: {
  title: string;
  id: string;
  icon: ReactNode;
  detail: string;
  account?: string;
  error: string;
  retry: () => void;
  loaded: boolean;
  children: ReactNode;
}) {
  return (
    <ClientConnectionCard
      id={id}
      name={title}
      icon={icon}
      account={account || detail}
      tone={error ? "attention" : account ? "ok" : "idle"}
      status={
        error
          ? "Verificar acesso"
          : !loaded
            ? "Consultando…"
            : account
              ? "Conectada"
              : "Não conectada"
      }
      actionLabel={loaded && !account ? "Conectar" : "Gerenciar"}
    >
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button type="button" className={secondary} onClick={retry}>
            Tentar novamente
          </button>
        </>
      ) : !loaded ? (
        <p role="status">Consultando conexão…</p>
      ) : (
        children
      )}
    </ClientConnectionCard>
  );
}

function GoogleAccount({
  product,
  companyId,
  admin,
  account,
  reload,
}: { product: GoogleTool; account?: string; reload: () => void } & Props) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function update(action: "connect" | "disconnect") {
    setBusy(true);
    setError("");
    try {
      const data = await request<{ url?: string }>(companyId, false, {
        action,
        product,
        account,
      });
      if (action === "connect") {
        if (!data.url) throw Error("Não foi possível iniciar a autorização.");
        window.location.assign(data.url);
      } else reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tente novamente.");
      setBusy(false);
    }
  }
  return (
    <>
      <p>{tools[product].usage}</p>
      <p className="text-xs text-slate-500">
        A autorização vale para seu usuário na empresa selecionada.{" "}
        <a
          className="underline"
          href="/privacidade"
          target="_blank"
          rel="noreferrer"
        >
          Política de Privacidade
        </a>
      </p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {account && (
          <a className={primary} href={googlePath(product, admin)}>
            {tools[product].open}
            <ArrowRight size={16} />
          </a>
        )}
        <button
          type="button"
          className={secondary}
          disabled={busy}
          onClick={() => update("connect")}
        >
          <GoogleBrandIcon size={20} />
          {account ? "Reconectar" : "Conectar com o Google"}
        </button>
        {account && (
          <button
            type="button"
            className={secondary}
            disabled={busy}
            onClick={() => setConfirm(!confirm)}
          >
            Desconectar
          </button>
        )}
      </div>
      {account && confirm && (
        <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-amber-950">
          <p>
            Desconectar {account} deste recurso? As outras conexões continuam
            ativas.
          </p>
          <button
            className={secondary}
            type="button"
            disabled={busy}
            onClick={() => update("disconnect")}
          >
            Confirmar desconexão
          </button>
        </div>
      )}
    </>
  );
}

/** One card for video meetings: the calendar creates the Meet link and the follow-up reads the finished meeting. */
function CalendarCard({ companyId, admin, children }: Props & { children: ReactNode }) {
  const { data, error, retry } = useConnections<Calendar>(companyId, true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function run(body: Record<string, unknown>) {
    setBusy(true);
    setNotice("");
    try {
      const r = await request<{ url?: string }>(companyId, true, body);
      if (r.url) window.location.assign(r.url);
      else {
        retry();
        setNotice(
          body.action === "disconnect"
            ? "Calendário desconectado."
            : "Preferências salvas.",
        );
      }
      return true;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Tente novamente.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  const count = data?.connections.length ?? 0;
  return (
    <WorkspaceCard
      title="Reuniões por vídeo (Google Meet)"
      icon={<GoogleMeetIcon size={28} />}
      id={googleCards.calendar}
      detail="Google Agenda e links do Meet"
      loaded={!!data}
      retry={retry}
      error={error}
      account={
        count > 1
          ? count + " atendimentos conectados"
          : data?.connections[0]?.account
      }
    >
      {notice && (
        <p className="rounded-lg bg-blue-50 p-3" role="status">
          {notice}
        </p>
      )}
      {data && !data.enabled && (
        <p>Ative a Agenda da empresa para conectar um calendário.</p>
      )}
      {data && (data.enabled || count > 0) && (
        <CalendarSettings
          connectionsOnly
          resources={data.resources}
          connections={data.connections}
          run={run}
          saving={busy}
          active={data.enabled}
        />
      )}
      <a
        className={secondary}
        href={admin ? googleTools.meet.admin : googleTools.meet.client}
      >
        Abrir Agenda
        <ArrowRight size={16} />
      </a>
      <section className="space-y-3 border-t border-slate-200 pt-4">
        <h3 className="font-semibold">Depois da reunião</h3>
        {children}
      </section>
    </WorkspaceCard>
  );
}

export function GoogleWorkspaceCards(props: Props) {
  const { data, error, retry } = useConnections<Links>(props.companyId, false);
  return (
    <>
      {props.admin && <CalendarCard {...props}>
        {error ? (
          <button type="button" className={secondary} onClick={retry}>
            Tentar novamente
          </button>
        ) : data ? (
          <GoogleAccount
            {...props}
            product="meet"
            account={data.connections.find((c) => c.product === "meet")?.account}
            reload={retry}
          />
        ) : (
          <p role="status">Consultando conexão…</p>
        )}
      </CalendarCard>}
      {(["drive", "contacts"] as const).map((product) => {
        const { icon: Icon, label } = tools[product];
        const account = data?.connections.find(
          (c) => c.product === product,
        )?.account;
        return (
          <WorkspaceCard
            key={product}
            title={googleTools[product].title}
            id={googleCards[product]}
            icon={<Icon size={28} />}
            detail={label}
            account={account}
            loaded={!!data}
            retry={retry}
            error={error}
          >
            <GoogleAccount
              {...props}
              product={product}
              account={account}
              reload={retry}
            />
          </WorkspaceCard>
        );
      })}
    </>
  );
}
