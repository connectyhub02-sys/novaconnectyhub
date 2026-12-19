import { integrationDocs, integrationIntro } from "@/lib/connectyhub-api/integration-documentation";
import { integrationBase } from "@/lib/connectyhub-api/integration-contract";
import { ApiDocsTopics } from "./api-docs-navigation";

const topics = [["integracoes", "Acesso e fluxo"], ...integrationDocs.map(r =>
  ["integracoes/" + r.name, r.method + " /" + r.name] as const)] as const;

export function IntegrationNavigation({selected}:{selected:string}) {
  return <ApiDocsTopics title="Google, YouTube e Bing" selected={selected} items={topics}/>;
}

export function IntegrationApiDocs({selected}:{selected:string}) {
  const current = topics.some(t=>t[0]===selected) ? selected : "integracoes";
  return <div className="space-y-5 text-sm leading-6 text-slate-300">
    <section id="integracoes" hidden={current!=="integracoes"} className="space-y-4">
      <h2 className="text-2xl font-semibold text-white">Google, YouTube e Bing</h2>
      <code className="break-all text-cyan-200">{integrationBase}</code>
      {integrationIntro.map(text=><p key={text}>{text}</p>)}
      <div className="divide-y divide-white/10">{integrationDocs.map(row=>
        <a key={row.name} href={"#integracoes/"+row.name} className="block py-3 hover:text-white">
          <code className="mr-3 text-cyan-200">{row.method} /{row.name}</code>{row.title}
        </a>)}</div>
    </section>
    {integrationDocs.map(row=><section id={"integracoes/"+row.name} hidden={current!=="integracoes/"+row.name}
      key={row.name} className="space-y-4">
      <a className="text-cyan-200" href="#integracoes">← Todas as operações</a>
      <h2 className="text-xl font-semibold text-white">{row.title}</h2>
      <code className="block break-all text-cyan-200">{row.method} /api/v1/integrations/{row.name}</code>
      <p>Escopos exigidos · <code>{row.scopes}</code></p>
      {row.details&&<p>{row.method==="GET"?"Parâmetros":"Corpo JSON"} · {row.details}</p>}
      <p>{row.result}</p>
      <h3 className="font-semibold text-white">Exemplo em Bash</h3>
      <pre className="whitespace-pre-wrap break-all rounded-xl border border-white/10 bg-black/25 p-4">{row.command}</pre>
      {row.method==="POST"&&<p>Confira os valores antes de executar. Cada nova ação exige uma Idempotency-Key própria.</p>}
    </section>)}
  </div>;
}
