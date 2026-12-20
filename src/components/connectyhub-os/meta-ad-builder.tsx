"use client";
import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import type { ExtendedOperation } from "@/lib/meta/expanded-contract";

type Setup = { account: string; page: string; numbers: { phone_number_id: string; display_phone: string }[] };
type Receipt = { id?: string; image_hash?: string; video_id?: string; receipt?: string };
const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal";
const primary = "rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
function encode(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("Não foi possível ler a mídia."));
    reader.readAsDataURL(file);
  });
}
export function MetaAdBuilder({ companyId, currency, pixelProblem, onOpenPixel }: { companyId?: string; currency?: string | null; pixelProblem?: string | null; onOpenPixel?: () => void }) {
  const url = "/api/dashboard/meta-tools?" + new URLSearchParams(companyId ? { companyId } : {});
  const [setup, setSetup] = useState<Setup>();
  const [destination, setDest] = useState("WEBSITE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [progress, setProgress] = useState("");
  const [done, setDone] = useState<Record<string, Receipt>>({});
  const [version, setVersion] = useState(0);
  const started = Object.keys(done).length > 0;
  // The form opens already loaded (no accordion to expand).
  useEffect(() => {
    const abort = new AbortController();
    fetch(url + "&view=setup", { cache: "no-store", signal: abort.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw Error(data.error);
        setDest(data.numbers?.length ? "WHATSAPP" : "WEBSITE");
        setSetup(data);
      })
      .catch((e) => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Confira a conexão Meta."); });
    return () => abort.abort();
  }, [url]);
  async function submit(form: HTMLFormElement) {
    if (busy || uncertain || done.ad || !setup) return;
    const data = new FormData(form);
    const v = (key: string) => String(data.get(key) || "").trim();
    const image = data.get("image") as File,
      video = data.get("video") as File;
    const name = v("name"),
      country = v("country").toUpperCase();
    const target = destination === "WHATSAPP" ? { connection_id: v("sender") } : { link: v("site") };
    const current = { ...done };
    async function step(
      key: string,
      label: string,
      action: ExtendedOperation,
      body: Record<string, unknown>,
    ) {
      if (current[key]) return current[key];
      setProgress(label);
      let response: Response, result;
      try {
        response = await fetch(url + "&action=" + action, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, account: setup?.account, page: setup?.page }),
        });
        result = await response.json();
      } catch {
        setUncertain(true);
        throw Error("Sem confirmação da Meta. Confira os objetos na conta de anúncios antes de continuar.");
      }
      if (!response.ok) {
        if (result.uncertain) setUncertain(true);
        throw Error(result.error || "Não foi possível concluir.");
      }
      current[key] = result;
      setDone({ ...current });
      return result as Receipt;
    }
    setBusy(true);
    setError("");
    try {
      if (!image.size || image.size > 8388608 || video?.size > 26214400)
        throw Error("Use uma imagem de até 8 MiB e um vídeo de até 25 MiB.");
      if (destination === "WEBSITE" && !/^https:\/\//i.test(v("site"))) throw Error("Informe um link HTTPS.");
      const cover = await step("cover", "Enviando a imagem", "upload_ad_media", {
        mime_type: image.type,
        base64: await encode(image),
      });
      const clip = video?.size
        ? await step("clip", "Enviando o vídeo", "upload_ad_media", {
            mime_type: video.type,
            base64: await encode(video),
          })
        : undefined;
      const campaign = await step("campaign", "Criando campanha pausada", "create_campaign", {
        name,
        country,
        category: v("category"),
        destination,
      });
      const set = await step("set", "Preparando o público", "create_adset", {
        name,
        country,
        city_key: v("city") || undefined,
        destination,
        connection_id: target.connection_id,
        campaign_id: campaign.id,
        daily_budget_brl: Number(v("budget")),
        end_time: new Date(Date.now() + Number(v("days")) * 86400000).toISOString(),
      });
      await step("creative", "Montando o criativo", "create_creative", {
        name,
        message: v("message"),
        destination,
        ...target,
        image_hash: cover.image_hash,
        image_receipt: cover.receipt,
        video_id: clip?.video_id,
        video_receipt: clip?.receipt,
      });
      await step("ad", "Conferindo o anúncio pausado", "create_ad", {
        name,
        adset_id: set.id,
        creative_id: current.creative.id,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível preparar o anúncio.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }
  // Creation works only on ad accounts billed in reais; say so before the form is filled in.
  if (currency && currency !== "BRL")
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-amber-900">
        <p className="rounded-lg bg-amber-50 p-3">Esta conta de anúncios cobra em {currency}. A criação pelo painel funciona com contas em reais (BRL). Escolha uma conta em reais no seletor de conta ou crie uma na Meta.</p>
      </section>
    );
  return (
    <section className="rounded-2xl border border-slate-200 bg-white text-slate-900">
      <h2 className="flex items-center gap-2 p-5 font-semibold">
        <Megaphone className="text-blue-600" size={18} />
        Criar campanha manual
      </h2>
      <div className="space-y-4 border-t border-slate-100 p-5">
        {setup && (
          <form
            key={version}
            onSubmit={(e) => {
              e.preventDefault();
              void submit(e.currentTarget);
            }}
            className="space-y-4"
          >
            <p className="text-sm text-slate-600">
              A campanha nasce pausada e não gasta nada. Depois, ligue o botão azul dela na aba Campanhas.
            </p>
            {destination === "WEBSITE" && pixelProblem && (
              <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {pixelProblem}{" "}
                {onOpenPixel && <button type="button" className="font-semibold underline" onClick={onOpenPixel}>Abrir Medição e pixel</button>}
              </p>
            )}
            <fieldset
              disabled={busy || uncertain || !!done.ad}
              className="grid gap-4 text-sm font-medium sm:grid-cols-2 lg:grid-cols-3"
            >
              <label>
                Nome da campanha
                <input required name="name" maxLength={150} className={field} readOnly={!!done.campaign} />
              </label>
              <label>
                Destino
                <select
                  className={field}
                  value={destination}
                  disabled={!!done.campaign}
                  onChange={(e) => setDest(e.target.value)}
                >
                  <option value="WEBSITE">Site</option>
                  <option value="WHATSAPP">WhatsApp</option>
                </select>
              </label>
              {destination === "WEBSITE" ? (
                <label>
                  Link de destino
                  <input readOnly={!!done.creative} required name="site" type="url" placeholder="https://" className={field} />
                </label>
              ) : (
                <label>
                  Número da Página
                  <select inert={!!done.set} name="sender" required className={field}>
                    <option value="">Selecione um número conectado</option>
                    {setup.numbers.map((n) => (
                      <option key={n.phone_number_id} value={n.phone_number_id}>
                        {n.display_phone}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Categoria especial
                <select required name="category" defaultValue="" className={field} disabled={!!done.campaign}>
                  <option value="">Selecione a categoria</option>
                  <option value="NONE">Nenhuma</option>
                  <option value="HOUSING">Habitação e imóveis</option>
                  <option value="EMPLOYMENT">Emprego</option>
                  <option value="CREDIT">Crédito</option>
                </select>
              </label>
              <label>
                País (sigla)
                <input
                  className={field}
                  required
                  name="country"
                  defaultValue="BR"
                  pattern="[a-zA-Z]{2}"
                  readOnly={!!done.campaign}
                />
              </label>
              <CityPicker url={url} locked={!!done.set} />
              <label>
                Orçamento diário (R$)
                <input
                  required
                  type="number"
                  min="1"
                  max="100000"
                  step="0.01"
                  name="budget"
                  className={field}
                  readOnly={!!done.set}
                />
              </label>
              <label>
                Duração em dias
                <input
                  required
                  name="days"
                  type="number"
                  min="1"
                  max="90"
                  defaultValue="7"
                  className={field}
                  readOnly={!!done.set}
                />
              </label>
              <label>
                Imagem ou capa · até 8 MiB
                <input inert={!!done.cover} required type="file" name="image" accept="image/jpeg,image/png" className={field} />
              </label>
              <label>
                Vídeo opcional · até 25 MiB
                <input inert={!!done.clip || !!done.creative} type="file" name="video" accept="video/mp4" className={field} />
              </label>
              <label className="sm:col-span-2">
                Texto do anúncio
                <textarea readOnly={!!done.creative} name="message" required rows={3} maxLength={2200} className={field} />
              </label>
            </fieldset>
            {started && (
              <p className="text-xs text-slate-600">
                Etapas concluídas serão preservadas nesta tela, inclusive as mídias enviadas.{" "}
                {done.campaign && "Campanha " + done.campaign.id} {done.set && " · Conjunto " + done.set.id}
              </p>
            )}
            {done.ad ? (
              <p role="status" className="font-medium text-emerald-700">
                Anúncio {done.ad.id} criado e pausado.
              </p>
            ) : (
              <button className={primary} disabled={busy || uncertain || (destination === "WEBSITE" && !!pixelProblem)}>
                {busy ? progress : started ? "Retomar criação" : "Criar campanha pausada"}
              </button>
            )}
            {!busy && (started || uncertain) && (
              <button
                type="button"
                className="ml-3 text-sm text-blue-700"
                onClick={() => {
                  setVersion(version + 1);
                  setDone({});
                  setUncertain(false);
                  setError("");
                  setDest("WEBSITE");
                }}
              >
                Novo formulário (mantém itens na Meta)
              </button>
            )}
          </form>
        )}
        {!setup && !error && <p role="status">Verificando conta…</p>}
        {error && (
          <p className="text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

type City = { key: string; name: string; region: string };
/** City search by name (Meta's location list); sends the chosen city's key in the hidden "city" field. */
function CityPicker({ url, locked }: { url: string; locked: boolean }) {
  const [query, setQuery] = useState(""), [cities, setCities] = useState<City[]>([]), [city, setCity] = useState<City | null>(null);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || (city && q === city.name)) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      fetch(`${url}&view=cities&q=${encodeURIComponent(q)}`, { cache: "no-store", signal: abort.signal })
        .then((r) => r.json()).then((d) => setCities(Array.isArray(d.cities) ? d.cities : [])).catch(() => {});
    }, 350);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [query, url, city]);
  return (
    <div className="relative">
      <label>
        Cidade (opcional)
        <input className={field} placeholder="País inteiro" value={query} readOnly={locked}
          onChange={(e) => { setQuery(e.target.value); setCity(null); if (e.target.value.trim().length < 2) setCities([]); }} />
      </label>
      <input type="hidden" name="city" value={city?.key ?? ""} />
      {city && <p className="mt-1 text-xs font-normal text-emerald-700">{city.name}{city.region ? ` · ${city.region}` : ""} e 25 km ao redor</p>}
      {!city && cities.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {cities.map((c) => (
            <li key={c.key}>
              <button type="button" className="w-full px-3 py-2 text-left text-sm font-normal hover:bg-blue-50" onClick={() => { setCity(c); setQuery(c.name); setCities([]); }}>
                {c.name}<span className="text-xs text-slate-400">{c.region ? ` · ${c.region}` : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
