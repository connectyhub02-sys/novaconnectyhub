import type {Metadata} from 'next';
import {ApiDocsProductNavigation} from '@/components/connectyhub-os/api-docs-navigation';
import {PublicSiteHeader} from '@/components/seo/public-site-header';
import {IntelligenceDocs} from '@/components/connectyhub-os/intelligence-docs';
export const metadata:Metadata={title:'Documentação da API de Consultas e Pesquisa | ConnectyHub',description:'Comece pela API de CNPJ, CEP e validação de dados. Chaves, créditos, sandbox, exemplos e OpenAPI.',alternates:{canonical:'/docs/api/consultas'}};
export default function Page(){return <div className="min-h-screen bg-[#070b14] text-slate-200"><PublicSiteHeader active="api"/><ApiDocsProductNavigation active="consultas" basePath="/docs/api"/><main className="mx-auto max-w-5xl px-5 py-12 sm:px-8"><IntelligenceDocs/></main></div>;}
