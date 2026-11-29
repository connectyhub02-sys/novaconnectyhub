import Link from "next/link";
export function BingConnectionStatus({ admin = false }: { admin?: boolean }) {
  return <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <h2 className="font-semibold">Bing Webmaster Tools</h2>
    <p className="mt-2 text-sm text-amber-800">Conexão de estatísticas em preparação.</p>
    <details className="mt-2 text-sm text-slate-600"><summary className="cursor-pointer py-2">O que falta para conectar</summary>
      <p className="mt-2">A autorização do Bing por empresa ainda precisa ser implementada. Até lá, consulte seus sites diretamente no Bing Webmaster Tools.</p>
      <p className="mt-2">IndexNow e sitemap informam URLs ao buscador, mas não liberam estatísticas nem garantem indexação ou posição nos resultados.</p>
      {admin && <p className="mt-2">Faltam configurar o aplicativo OAuth do Bing e concluir o fluxo de autorização, seleção de site e relatórios por empresa. A conexão Google é independente.</p>}
    </details>
    <div className="mt-2 flex flex-wrap gap-3 text-sm"><a className="ch-btn ch-btn-secondary" href="https://www.bing.com/webmasters/" target="_blank" rel="noreferrer">Acessar meus sites no Bing ↗</a>{admin && <Link className="ch-link inline-flex min-h-11 items-center" href="/sitemap.xml" target="_blank">Sitemap público</Link>}</div>
  </section>;
}
