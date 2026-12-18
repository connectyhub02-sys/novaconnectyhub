"use client";
import { useState } from "react";
import { ChartNoAxesCombined } from "lucide-react";

type Values = Record<string, number | null>;
type Overview = {
  values: Values;
  reach_method: string;
  posts: Array<{ id: string; caption: string; timestamp: string }>;
};
type Post = { id: string; caption: string; values: Values | null };
const fmt = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("pt-BR"));
const select = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm";
export function MetaProfileInsights({ companyId }: { companyId: string }) {
  const [days, setDays] = useState("7");
  const [network, setNetwork] = useState("instagram");
  const [data, setData] = useState<Overview>();
  const [selected, setSelected] = useState<string[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function reset() {
    setData(undefined);
    setSelected([]);
    setPosts([]);
    setError("");
  }
  async function load(compare = false) {
    setBusy(true);
    setError("");
    if (!compare) reset();
    try {
      const params = new URLSearchParams({ companyId, network, days });
      if (compare) params.set("ids", selected.join(","));
      const response = await fetch("/api/dashboard/meta-tools?" + params, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Não foi possível consultar a Meta.");
      if (compare) setPosts(result.data);
      else setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Conferir a conexão Meta.");
    } finally {
      setBusy(false);
    }
  }
  const labels: Record<string, string> = {
    views: "Visualizações",
    reach: data?.reach_method === "daily_sum" ? "Alcance diário somado" : "Alcance",
    interactions: "Interações",
    followers: "Seguidores atuais",
    net_followers: "Saldo de seguidores",
  };
  return (
    <details className="mb-4 rounded-2xl border border-slate-200 bg-white text-slate-900">
      <summary className="cursor-pointer px-5 py-4 font-semibold">
        <ChartNoAxesCombined className="mx-2 inline text-blue-600" size={18} />
        Desempenho no Instagram e Facebook
      </summary>
      <div className="space-y-4 border-t border-slate-100 p-5">
        <div className="flex flex-wrap gap-2">
          <select
            className={select}
            aria-label="Rede social"
            disabled={busy}
            value={network}
            onChange={(e) => {
              reset();
              setNetwork(e.target.value);
            }}
          >
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
          </select>
          <select
            className={select}
            aria-label="Período"
            disabled={busy}
            value={days}
            onChange={(e) => {
              reset();
              setDays(e.target.value);
            }}
          >
            {[7, 14, 28].map((n) => (
              <option key={n} value={n}>
                Últimos {n} dias completos
              </option>
            ))}
          </select>
          <button
            type="button"
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            disabled={busy}
            onClick={() => void load()}
          >
            {busy ? "Consultando…" : "Consultar métricas"}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}
        {data && (
          <>
            <dl className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 lg:grid-cols-5">
              {Object.entries(labels).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-slate-600">{v}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums">{fmt(data.values[k])}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-slate-600">
              Dias em UTC · {fmt(data.values.follows)} novos seguidores · {fmt(data.values.unfollows)}{" "}
              deixaram de seguir. O traço indica dado indisponível.{" "}
              {network === "facebook" ? "A soma diária pode incluir a mesma pessoa em dias diferentes." : ""}
            </p>
            {data.posts.length > 0 && (
              <>
                <h3 className="text-sm font-semibold">
                  Compare até seis publicações recentes pelo total acumulado
                </h3>
                <div className="max-h-44 divide-y divide-slate-100 overflow-auto">
                  {data.posts.map((p) => (
                    <label className="flex items-center gap-3 py-2 text-sm" key={p.id}>
                      <input
                        type="checkbox"
                        checked={selected.includes(p.id)}
                        disabled={busy || (selected.length === 6 && !selected.includes(p.id))}
                        onChange={(e) => {
                          setSelected(
                            e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id),
                          );
                          setPosts([]);
                        }}
                      />
                      <span className="shrink-0 text-xs text-slate-500">
                        {new Date(p.timestamp).toLocaleDateString("pt-BR")}
                      </span>
                      <span className="truncate">{p.caption || p.id}</span>
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!selected.length || busy}
                  className={select + " font-semibold text-blue-700 disabled:opacity-50"}
                  onClick={() => void load(true)}
                >
                  Comparar selecionadas ({selected.length})
                </button>
              </>
            )}
            {posts.length > 0 && (
              <div className="overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      {[
                        "Publicação",
                        "Visualizações",
                        "Alcance",
                        "Interações",
                        "Curtidas",
                        "Comentários",
                        "Compartilhamentos",
                      ].map((h) => (
                        <th className="p-2" key={h}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {posts.map((post) => (
                      <tr className="border-t border-slate-100" key={post.id}>
                        <td className="max-w-64 truncate p-2">{post.caption || post.id}</td>
                        {["views", "reach", "interactions", "likes", "comments", "shares"].map((k) => (
                          <td className="p-2 tabular-nums" key={k}>
                            {fmt(post.values?.[k])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}
