"use client";
import { useEffect, useRef, useState } from "react";
import { GoogleDriveIcon } from "@/components/brand/google-pilot";
import { googleHubPath } from "@/lib/voice-pilot/locations";
import { chooseDocument } from "./voice-picker";

export function DriveFileButton({
  org,
  onFile,
}: {
  org: string;
  onFile: (file: File) => void;
}) {
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const current = useRef(org);
  useEffect(() => {
    current.current = org;
    return () => {
      current.current = "";
    };
  }, [org]);
  async function pick() {
    setBusy(true);
    setNotice("");
    async function post(body: object) {
      const res = await fetch("/api/dashboard/voice-pilot", {
        method: "POST",
        headers: { "content-type": "application/json", "x-company": org },
        body: JSON.stringify(body),
      });
      if (!res.ok)
        throw Error("Confira a conexão do Google Drive em Contas conectadas.");
      return res.json();
    }
    try {
      const status = await post({ action: "status" });
      const account = status.connections.find(
        (c: { product: string }) => c.product === "drive",
      )?.account;
      if (!account) {
        setNotice(
          "Conecte o Drive em Contas conectadas e volte para escolher o arquivo.",
        );
        return;
      }
      if (!status.pickerReady)
        throw Error(
          "O seletor do Google Drive ainda não está disponível. Use um arquivo do dispositivo.",
        );
      const { picker } = await post({ action: "picker", account });
      await chooseDocument(picker, async (id) => {
        if (current.current !== org || !/^[a-zA-Z0-9_-]{8,160}$/.test(id))
          return;
        setBusy(true);
        try {
          const base =
            "https://www.googleapis.com/drive/v3/files/" +
            id +
            "?supportsAllDrives=true&";
          const get = async (query: string) => {
            const res = await fetch(base + query, {
              headers: { Authorization: "Bearer " + picker.token },
              cache: "no-store",
              signal: AbortSignal.timeout(60000),
            });
            if (!res.ok) throw Error("Falha ao ler o arquivo do Drive.");
            return res;
          };
          const file = await (
            await get("fields=name,mimeType,size,trashed")
          ).json();
          if (
            file.trashed ||
            !file.size ||
            Number(file.size) > 50 * 1024 * 1024 ||
            file.mimeType.startsWith("application/vnd.google-apps.")
          )
            throw Error(
              "Escolha um arquivo de até 50 MB. Exporte documentos nativos do Google antes de anexar.",
            );
          const data = await (await get("alt=media")).blob();
          if (data.size !== Number(file.size))
            throw Error("O arquivo mudou. Selecione novamente.");
          if (current.current === org)
            onFile(new File([data], file.name, { type: file.mimeType }));
        } catch (e) {
          setNotice(e instanceof Error ? e.message : "Falha na importação.");
        } finally {
          setBusy(false);
        }
      });
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Drive indisponível.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        type="button"
        disabled={busy || !org}
        className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
        onClick={pick}
      >
        <GoogleDriveIcon size={18} />
        {busy ? "Abrindo Drive…" : "Escolher no Drive"}
      </button>
      {notice && (
        <p role="status" className="mt-1 text-xs">
          {notice}{" "}
          <a
            className="underline"
            target="_blank"
            rel="noopener"
            href={googleHubPath("drive", location.pathname.startsWith("/admin/"))}
          >
            Gerenciar Google Drive
          </a>
        </p>
      )}
    </div>
  );
}
