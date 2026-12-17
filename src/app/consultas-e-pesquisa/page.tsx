import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Building2, MapPin, SearchCheck, ShieldCheck } from "lucide-react";
import { PublicSiteHeader } from "@/components/seo/public-site-header";
import { IntelligencePortfolio } from "@/components/connectyhub-os/intelligence-portfolio";

export const metadata: Metadata = {
 title: "Consultas e Pesquisa | ConnectyHub",
 description: "Pesquise por serviço, veja a disponibilidade e confira o valor por consulta em reais. Valide cadastros, consulte CNPJ e complete endereços.",
};

const questions = [
 ["Posso usar só as consultas?", "Sim. Crie uma conta e entre em Consultas e Pesquisa para adicionar saldo. Para usar agentes e outras ferramentas, escolha um plano que inclua esses recursos."],
 ["Quanto vou pagar?", "O catálogo mostra o preço por uso em reais. No painel você confere o valor da consulta antes de confirmar. O saldo de consultas é separado do de IA e voz."],
 ["O que significa Em integração?", "O serviço ainda não está disponível para uso. Quando há uma estimativa de preço, ela pode mudar até a liberação."],
 ["Como usar na qualificação?", "Na configuração do agente, escolha a pergunta e vincule uma verificação disponível. Defina os limites por lead e por dia. Validar o formato de um documento não comprova titularidade."],
 ["Posso conferir uma lista?", "As validações locais aceitam CSV ou XLSX de até 5 MB e 5.000 linhas. Confira o orçamento antes de confirmar o processamento."],
];

export default function Page(){
 return <div className="min-h-screen bg-[#070b14] text-slate-100 selection:bg-blue-500/30">
  <PublicSiteHeader active="intelligence"/>
  <main>
   <section className="relative overflow-hidden border-b border-white/10">
    <div aria-hidden className="pointer-events-none absolute -right-36 -top-40 h-[620px] w-[620px] rounded-full bg-blue-600/10 blur-3xl"/>
    <div className="relative mx-auto grid max-w-6xl gap-14 px-5 py-16 sm:px-8 sm:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center">
     <div><p className="inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-blue-400/10 px-3 py-1.5 text-xs font-medium text-blue-200"><SearchCheck size={15}/> CONSULTAS E PESQUISA</p>
      <h1 className="mt-6 text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl">Conheça melhor<br/>quem chega<br/><span className="text-blue-400">até você.</span></h1>
      <p className="mt-6 max-w-lg text-base leading-7 text-slate-400 sm:text-lg">Confira dados, consulte empresas e complete endereços. Tudo no seu painel, integrado ao seu sistema ou durante o atendimento do seu agente.</p>
      <div className="mt-8 flex flex-wrap gap-3">
       <a href="#portfolio" className="inline-flex items-center gap-3 rounded-xl bg-blue-600 px-6 py-3.5 font-semibold text-white hover:bg-blue-500">Ver consultas e preços <ArrowRight size={18}/></a>
       <Link href="/contratar/consultas/conta" className="inline-flex items-center rounded-xl border border-white/20 px-5 py-3 font-medium hover:bg-white/5">Acessar consultas</Link>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-300">As consultas são cobradas à parte e não estão incluídas no <Link className="underline" href="/iniciar">teste grátis da ConnectyHub</Link>.</p>
     </div>
     <div className="relative rounded-2xl border border-white/10 bg-[#0d1423] p-5 shadow-2xl shadow-black/30 sm:p-7">
      <div className="flex items-center justify-between border-b border-white/10 pb-5"><span className="flex items-center gap-2 text-sm font-medium"><SearchCheck className="text-blue-400" size={19}/>Uma conversa, dados mais completos</span><span className="rounded-md bg-white/5 px-2 py-1 text-[10px] text-slate-400">EXEMPLO</span></div>
      <p className="ml-8 mt-6 rounded-xl rounded-tr-sm bg-blue-600 px-4 py-3 text-sm leading-6">Quero conhecer a solução para a minha empresa.</p>
      <p className="mr-8 mt-3 rounded-xl rounded-tl-sm bg-white/5 px-4 py-3 text-sm leading-6 text-slate-300">Pode me informar o CNPJ e o CEP para completar seu cadastro?</p>
      <div className="my-6 flex justify-center"><div className="h-8 border-l border-dashed border-blue-400/40"/></div>
      <div className="space-y-3">{[[Building2,"Cadastro da empresa","Razão social, atividade e situação cadastral"],[MapPin,"Endereço preenchido","Logradouro, bairro, cidade e estado"],[ShieldCheck,"Dados conferidos","Validação de formato dos campos informados"]].map(([Icon,title,body])=>{const I=Icon as typeof Building2;return <div key={String(title)} className="flex gap-3 rounded-xl border border-white/10 bg-[#101c30] p-4"><I size={20} className="mt-0.5 shrink-0 text-blue-400"/><div><p className="text-sm font-medium">{String(title)}</p><p className="mt-1 text-xs leading-5 text-slate-400">{String(body)}</p></div><Check size={16} className="ml-auto shrink-0 text-emerald-400"/></div>;})}</div>
      <p className="mt-5 text-xs leading-5 text-slate-400">Verificações configuradas por você. O agente continua atendendo mesmo quando não há saldo para consultar.</p>
     </div>
    </div>
   </section>
   <section id="portfolio" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-12 sm:px-8">
    <div id="servicos" className="scroll-mt-24"><IntelligencePortfolio/></div>
   </section>
   <section className="border-y border-white/10 bg-[#0d1423]">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-9 sm:px-8">
     <div><h2 className="text-xl font-semibold">Já tem uma conta?</h2>
      <p className="mt-2 text-sm text-slate-300">Confira o saldo e escolha o serviço no painel.</p></div>
     <Link href="/dashboard/consultas" className="inline-flex items-center gap-3 rounded-xl bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-500">Abrir Consultas e Pesquisa <ArrowRight size={17}/></Link>
    </div>
   </section>
   <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
    <h2 className="mb-5 text-2xl font-semibold">Perguntas frequentes</h2>
    {questions.map(([q,a])=><details key={q} className="border-b border-white/10 py-4">
     <summary className="cursor-pointer font-medium">{q}</summary>
     <p className="mt-3 text-sm leading-6 text-slate-300">{a}</p>
    </details>)}
    <Link href="/consultas-e-pesquisa/termos" className="mt-6 inline-block text-sm text-blue-300 underline">Condições de uso e cobrança</Link>
   </section>
  </main>
 </div>;
}
