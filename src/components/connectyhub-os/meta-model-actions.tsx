"use client";
import { useState } from "react";
import type { OfficialTemplate } from "@/lib/meta/whatsapp-workspace-policy";
import { Pencil, Trash2 } from "lucide-react";

export type ModelAction = (body: Record<string, unknown>) => Promise<unknown>;
export function ModelActions({
  model,
  busy,
  save,
}: {
  model: OfficialTemplate;
  busy: boolean;
  save: ModelAction;
}) {
  const [mode, setMode] = useState<"edit_template" | "delete_template" | null>(null);
  const [error, setError] = useState("");
  const parts = model.components;
  const editable = model.category !== "AUTHENTICATION" && parts.some((c) => c.type === "BODY");
  const [text, setText] = useState(parts.map((c) => c.text || ""));
  const advanced =
    parts.some((c) => c.type === "CAROUSEL" || (c.type === "HEADER" && c.format !== "TEXT")) || !editable;
  const [raw, setRaw] = useState(JSON.stringify(parts, null, 2));
  async function send() {
    try {
      setError("");
      const changes =
        mode === "edit_template"
          ? {
              components: advanced
                ? JSON.parse(raw)
                : parts.map((part, i) => (part.text ? { ...part, text: text[i] } : part)),
            }
          : {};
      await save({ action: mode, id: model.id, name: model.name, ...changes });
      setMode(null);
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? "Revise o JSON dos componentes."
          : e instanceof Error
            ? e.message
            : "Falha ao alterar modelo.",
      );
    }
  }
  const button =
    "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-40";
  return (
    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
      {!mode ? (
        <>
          <button
            type="button"
            disabled={busy}
            className={button + " bg-blue-50 text-blue-800"}
            onClick={() => {
              setMode("edit_template");
              setError("");
            }}
          >
            <Pencil size={14} />
            Editar modelo
          </button>
          <button
            type="button"
            disabled={busy}
            className={button + " text-rose-700 hover:bg-rose-50"}
            onClick={() => {
              setMode("delete_template");
              setError("");
            }}
          >
            <Trash2 size={14} />
            Excluir
          </button>
        </>
      ) : (
        <div className="w-full space-y-3 text-sm">
          {mode === "delete_template" ? (
            <p>
              Excluir{" "}
              <strong>
                {model.name} · {model.language}
              </strong>{" "}
              na Meta? Campanhas que usam este modelo podem parar.
            </p>
          ) : (
            <>
              {advanced ? (
                <label className="block">
                  Componentes do modelo (JSON)
                  <textarea
                    rows={10}
                    className="mt-1 w-full rounded-lg border bg-white p-2 font-mono text-xs"
                    value={raw}
                    onChange={(e) => setRaw(e.target.value)}
                  />
                </label>
              ) : (
                parts.map((part, i) =>
                  part.text ? (
                    <label key={i} className="block">
                      {part.type === "BODY" ? "Mensagem" : part.type === "HEADER" ? "Título" : "Rodapé"}
                      <textarea
                        rows={part.type === "BODY" ? 5 : 2}
                        value={text[i]}
                        onChange={(e) => setText(text.map((v, j) => (i === j ? e.target.value : v)))}
                        className="mt-1 w-full rounded-lg border bg-white p-2"
                      />
                    </label>
                  ) : null,
                )
              )}
              <p className="text-xs text-slate-600">
                Mantenha as variáveis. A Meta pode exigir nova aprovação.
              </p>
            </>
          )}
          {error && (
            <p role="alert" className="text-rose-700">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void send()}
            className={
              button + (mode === "delete_template" ? " bg-rose-700 text-white" : " bg-blue-700 text-white")
            }
          >
            {mode === "delete_template" ? "Excluir na Meta" : "Enviar alteração"}
          </button>
          <button type="button" className={button} disabled={busy} onClick={() => setMode(null)}>
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
}
