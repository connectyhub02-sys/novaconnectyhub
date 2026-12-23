"use client";
import { useState } from "react";
import { FileUp, MessagesSquare, Send, Users } from "lucide-react";
import { contactsCsv, type ContactList } from "@/lib/meta/contact-list-policy";
import {
  ContactListEditor,
  listRequest,
  listUrl,
} from "./meta-contact-list-editor";
import { contactListsEndpoint } from "./meta-contact-lists";
import styles from "./voice-pilot.module.css";

type Contact = { name: string; phone: string };
export function VoiceAudience({
  org,
  line,
  admin,
}: {
  org: string;
  line: string;
  admin: boolean;
}) {
  const endpoint =
    contactListsEndpoint +
    "?company=" +
    encodeURIComponent(org) +
    (admin ? "&admin=1" : "");
  const campaign = admin
    ? "/admin/meta?tab=campaigns"
    : "/dashboard/chat-meta?tab=campaigns";
  const [mode, open] = useState<
    "file" | "inbox" | "saved" | "review" | "done" | null
  >(null);
  const [days, period] = useState("30"),
    [hot, qualify] = useState(false),
    [search, find] = useState("");
  const [contacts, update] = useState<Contact[]>([]),
    [lists, show] = useState<ContactList[]>([]);
  const [selected, choose] = useState<string[]>([]),
    [chosen, pick] = useState<ContactList>();
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [next, more] = useState<number | null>(null);
  async function browse(source: "inbox" | "saved", offset = 0) {
    wait(true);
    fail("");
    open(source);
    if (!offset) {
      update([]);
      show([]);
      choose([]);
      find("");
      more(null);
    }
    try {
      const data = await listRequest(
        listUrl(endpoint, {
          source,
          offset: String(offset),
          line,
          days,
          hot: hot ? "1" : "0",
        }),
      );
      if (source === "inbox") {
        const all: Contact[] = offset
          ? contacts.concat(data.contacts)
          : data.contacts;
        update([...new Map(all.map((c) => [c.phone, c])).values()]);
      } else show(offset ? lists.concat(data.lists) : data.lists);
      more(data.next);
      if (source === "inbox" && !offset && !data.contacts.length)
        fail("Nenhum contato elegível nesta página.");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const matches = (text: string) =>
    text.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  const visible = contacts.filter((c) => matches(c.name + " " + c.phone));
  const checked = new Set(selected);
  const review = (list: ContactList) => {
    pick(list);
    open("done");
    fail("");
  };
  const reset = () => {
    open(null);
    fail("");
    pick(undefined);
    update([]);
    choose([]);
    more(null);
  };
  return (
    <div className="min-w-0 space-y-4">
      <p>
        Prepare uma lista para convidar clientes a agendar uma ligação. Salvar a
        lista não envia mensagens nem inicia chamadas.
      </p>
      {!mode && (
        <div className={styles.row}>
          <button onClick={() => open("file")}>
            <FileUp size={16} />
            Importar arquivo
          </button>
          <button disabled={!line} onClick={() => open("inbox")}>
            <MessagesSquare size={16} />
            Importar do atendimento
          </button>
          <button onClick={() => browse("saved")}>
            <Users size={16} />
            Listas salvas
          </button>
        </div>
      )}
      {!line && (
        <p>Conecte a linha do agente para buscar contatos do atendimento.</p>
      )}
      {mode === "file" || mode === "review" ? (
        <ContactListEditor
          inline
          endpoint={endpoint}
          onSaved={review}
          onClose={() => (mode === "review" ? open("inbox") : reset())}
          seed={
            mode === "review"
              ? contactsCsv(contacts.filter((c) => checked.has(c.phone)))
              : undefined
          }
        />
      ) : (
        mode && (
          <button onClick={reset} disabled={busy}>
            ← Voltar às origens
          </button>
        )
      )}
      {mode === "inbox" && (
        <>
          <div className={styles.row}>
            <select
              aria-label="Período de contato"
              disabled={busy}
              value={days}
              onChange={(e) => {
                period(e.target.value);
                update([]);
                choose([]);
                more(null);
              }}
            >
              <option value="7">Últimos 7 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
              <option value="0">Todo o período</option>
            </select>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hot}
                disabled={busy}
                onChange={(e) => {
                  qualify(e.target.checked);
                  update([]);
                  choose([]);
                  more(null);
                }}
              />
              Apenas leads quentes
            </label>
            <button disabled={busy} onClick={() => browse("inbox")}>
              Buscar contatos
            </button>
          </div>
          <p>
            Somente quem escreveu para esta linha. Excluímos grupos, arquivados
            e contatos com pedido de saída. Uma conversa anterior não autoriza
            remarketing.
          </p>
        </>
      )}
      {busy && <p role="status">Buscando…</p>}
      {error && <p role="alert">{error}</p>}
      {(mode === "inbox" || mode === "saved") && (
        <>
          {(contacts.length > 0 || lists.length > 0) && (
            <input
              value={search}
              placeholder="Buscar nos resultados"
              aria-label="Buscar nos resultados"
              onChange={(e) => find(e.target.value)}
            />
          )}
          {mode === "saved" && !busy && !error && !lists.length && (
            <p>Nenhuma lista salva.</p>
          )}
          {mode === "saved" && (
            <div className={styles.list}>
              {lists
                .filter((l) => matches(l.name))
                .map((l) => (
                  <div key={l.id} className={styles.item}>
                    <strong className="mr-auto">{l.name}</strong>
                    {l.contact_count} contatos
                    <button onClick={() => review(l)}>Usar lista</button>
                  </div>
                ))}
            </div>
          )}
          {mode === "inbox" && contacts.length > 0 && (
            <>
              <div className={styles.row}>
                <button
                  onClick={() =>
                    choose([
                      ...new Set([...selected, ...visible.map((c) => c.phone)]),
                    ])
                  }
                >
                  Selecionar visíveis ({visible.length})
                </button>
                <button onClick={() => choose([])}>Limpar seleção</button>
              </div>
              <div className={styles.list}>
                {visible.map((c) => (
                  <label className={styles.item} key={c.phone}>
                    <input
                      type="checkbox"
                      checked={checked.has(c.phone)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...selected, c.phone]
                            : selected.filter((n) => n !== c.phone),
                        )
                      }
                    />
                    {c.name || "Sem nome"}
                    <small>•••• {c.phone.slice(-4)}</small>
                  </label>
                ))}
              </div>
              <button
                disabled={busy || !selected.length}
                onClick={() => open("review")}
              >
                Conferir seleção ({selected.length})
              </button>
            </>
          )}
          {next !== null && (
            <button disabled={busy} onClick={() => browse(mode, next)}>
              Carregar mais
            </button>
          )}
        </>
      )}
      {mode === "done" && chosen && (
        <p role="status" className={styles.notice}>
          <strong>{chosen.name}</strong> · {chosen.contact_count} contatos. Na
          nova campanha, escolha “Usar uma lista” e selecione este nome.
        </p>
      )}
      <div className="space-y-2 rounded-xl bg-blue-50/60 p-4">
        <h3 className="font-semibold">Do convite à ligação</h3>
        <ol className="list-decimal space-y-2 pl-4 text-sm">
          <li>
            Em Campanhas, escolha a lista, comprove o consentimento e revise um
            modelo aprovado com a opção “Agendar ligação”.
          </li>
          <li>
            Na conversa com o agente, combine um horário livre e confira a
            reserva na Agenda. Quem preferir mensagem continua pelo WhatsApp.
          </li>
          <li>
            No horário, o agente pede confirmação. Sem uma resposta afirmativa
            naquele momento, não liga.
          </li>
        </ol>
        <p>
          {admin
            ? "A discagem do piloto está restrita ao contato de teste."
            : "A discagem automática ainda está em teste interno."}{" "}
          A campanha oficial pode ter custo.
        </p>
        <a href={campaign}>
          <Send size={16} />
          Abrir campanhas oficiais
        </a>
      </div>
    </div>
  );
}
