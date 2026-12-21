import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Bot,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileSearch,
  KeyRound,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { AccessDenied } from '@/components/connectyhub-os/access-denied';
import { IntelligenceFreePreview } from '@/components/connectyhub-os/intelligence-free-preview';
import ui from '@/components/connectyhub-os/development.module.css';
import { getHistoricalIntelligenceService } from '@/lib/intelligence/catalog';
import { getCurrentWorkspace } from '@/lib/supabase/profile';
import { createServiceClient } from '@/lib/supabase/service';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'API de Consultas e Pesquisa | ConnectyHub',
  robots: { index: false, follow: false },
};

const channels: Record<string, string> = {
  api: 'API',
  panel: 'Painel',
  agent: 'Agentes',
  batch: 'Listas',
  admin_internal: 'Uso interno',
  all: 'Todos',
};
const statuses: Record<string, [string, string]> = {
  completed: ['Concluída', 'bg-emerald-50 text-emerald-800'],
  processing: ['Em andamento', 'bg-blue-50 text-blue-800'],
  uncertain: ['A conciliar', 'bg-amber-50 text-amber-900'],
  failed: ['Falhou', 'bg-rose-50 text-rose-800'],
};
const time = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});
const keysPath = '/admin/desenvolvedores?recurso=consultas';
const size = 6;
const countOnly = { count: 'exact', head: true } as const;
function value(result: { error: unknown; count: number | null }) {
  return result.error || result.count == null ? '—' : result.count.toLocaleString('pt-BR');
}

type Filters = { canal?: string; dias?: string; pagina?: string };
export default async function ConsultationApiPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;
  const { canal, dias, pagina } = await searchParams;
  const channel = typeof canal === 'string' && Object.hasOwn(channels, canal) ? canal : 'api';
  const days = dias === '7' || dias === '30' ? Number(dias) : 1;
  const page = typeof pagina === 'string' && /^[1-9]\d{0,5}$/.test(pagina) ? Number(pagina) : 1;
  const start = (page - 1) * size;
  const url = (source = channel, range = days, n = 1) =>
    `/admin/api-consultas?canal=${source}&dias=${range}&pagina=${n}`;

  const db = createServiceClient();
  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000).toISOString();
  function requests() {
    const query = db.from('intelligence_requests').select('id', countOnly).gte('created_at', since);
    return channel === 'all' ? query : query.eq('channel', channel);
  }
  const history = db
    .from('intelligence_requests')
    .select('id,created_at,service_code,channel,status,organizations(name)', { count: 'exact' })
    .gte('created_at', since);
  if (channel !== 'all') history.eq('channel', channel);
  const [recent, complete, pending, failed, agents, keys] = await Promise.all([
    history
      .order('created_at', { ascending: false })
      .order('id')
      .range(start, start + size - 1),
    requests().eq('status', 'completed'),
    requests().in('status', ['processing', 'uncertain']),
    requests().eq('status', 'failed'),
    db
      .from('intelligence_agent_configs')
      .select('agent_id', countOnly)
      .contains('config', { enabled: true, rules: [{ enabled: true }] }),
    db
      .from('intelligence_api_keys')
      .select('id', countOnly)
      .is('revoked_at', null)
      .or('expires_at.is.null,expires_at.gt.' + now.toISOString()),
  ]);
  const metrics = [
    ['Solicitações', recent, Activity, 'text-blue-700'],
    ['Concluídas', complete, CheckCircle2, 'text-emerald-700'],
    ['Em aberto', pending, Clock3, 'text-amber-700'],
    ['Falhas', failed, CircleAlert, 'text-rose-700'],
  ] as const;
  const total = recent.count ?? 0;
  return (
    <div className={ui.page}>
      <header className={ui.header}>
        <div>
          <h1>
            <FileSearch size={24} />
            API de Consultas e Pesquisa
          </h1>
          <p>Atividade por canal · {time.format(now)} (Brasília)</p>
        </div>
        <div className={ui.links}>
          <Link className={ui.action} href="/admin/documentacao#consultas">
            <BookOpen size={16} /> Documentação
          </Link>
          <Link className={ui.primary} href="/admin/operacao/consultas">
            <FileSearch size={16} />
            Consultar agora
          </Link>
          <Link className={ui.action} href={keysPath}>
            <KeyRound size={16} /> Criar ou gerenciar chaves
          </Link>
        </div>
      </header>
      <div className={ui.toolbar}>
        <nav className={ui.tabs} aria-label="Canal de consulta">
          {Object.entries(channels).map(([id, label]) => (
            <Link
              key={id}
              href={url(id)}
              prefetch={false}
              aria-current={channel === id ? 'page' : undefined}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-50 aria-[current=page]:bg-blue-50 aria-[current=page]:text-blue-800"
            >
              {label}
            </Link>
          ))}
        </nav>
        <nav className={ui.links} aria-label="Período das consultas">
          {[1, 7, 30].map((n) => (
            <Link
              key={n}
              href={url(channel, n)}
              prefetch={false}
              aria-current={days === n ? 'page' : undefined}
              className={days === n ? ui.primary : ui.action}
            >
              {n === 1 ? '24 h' : n + ' dias'}
            </Link>
          ))}
        </nav>
      </div>
      <dl className={ui.metrics}>
        {metrics.map(([label, result, Icon, color]) => (
          <div key={label} className={ui.tile}>
            <dt className="flex items-center gap-2 text-[13px] text-slate-600">
              <Icon size={16} className={color} />
              {label}
            </dt>
            <dd>
              <strong>{value(result)}</strong>
            </dd>
          </div>
        ))}
      </dl>
      {[recent, complete, pending, failed, agents, keys].some((r) => r.error || r.count == null) && (
        <p role="alert" className="text-sm text-amber-800">
          Alguns indicadores estão indisponíveis. O traço indica ausência de leitura.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(290px,1fr)]">
        <section className={ui.card}>
          <div className={ui.meterHeading}>
            <h2>Histórico de consultas</h2>
            <small>
              {channels[channel]} · {days === 1 ? '24 h' : days + ' dias'}
            </small>
          </div>
          {recent.error ? (
            <p role="alert" className="py-5">
              Não foi possível carregar o histórico.
            </p>
          ) : recent.data?.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {recent.data.map((row) => {
                const [label, tone] = statuses[row.status] ?? ['Outro', 'bg-slate-100 text-slate-700'];
                const company = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
                return (
                  <li key={row.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="break-words font-medium">
                        {getHistoricalIntelligenceService(row.service_code)?.name ?? row.service_code}
                      </p>
                      <p className="mt-1 break-words text-xs text-slate-600">
                        {company?.name ?? 'Empresa indisponível'} · {channels[row.channel] ?? 'Outro'} ·{' '}
                        {time.format(new Date(row.created_at))}
                      </p>
                    </div>
                    <span className={'shrink-0 rounded-full px-2 py-1 text-xs font-medium ' + tone}>
                      {label}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 px-3 py-12 text-center">
              <FileSearch className="mb-1 rounded-xl bg-blue-50 p-2.5 text-blue-700" size={44} />
              <p className="font-semibold">
                {page === 1 ? 'Nenhuma consulta neste período' : 'Nenhum registro nesta página'}
              </p>
              <p className="max-w-sm text-sm text-slate-600">
                {channel === 'api'
                  ? 'Aqui aparecem as solicitações de sistemas integrados com chaves da ConnectyHub.'
                  : 'Selecione outro canal ou amplie o período para conferir mais solicitações.'}
              </p>
            </div>
          )}
          {(total > size || page > 1) && (
            <nav className={ui.pager} aria-label="Histórico">
              <span>{value(recent)} solicitações</span>
              <div className={ui.links}>
                {page > 1 && (
                  <Link className={ui.action} href={url(channel, days, page - 1)}>
                    Anterior
                  </Link>
                )}
                {start + size < total && (
                  <Link className={ui.action} href={url(channel, days, page + 1)}>
                    Próxima
                  </Link>
                )}
              </div>
            </nav>
          )}
        </section>
        <section className={ui.card}>
          <h2>Configuração da plataforma</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2">
                <KeyRound size={16} />
                Chaves vigentes
              </dt>
              <dd className="font-semibold">{value(keys)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2">
                <Bot size={16} />
                Agentes com regras ativas
              </dt>
              <dd className="font-semibold">{value(agents)}</dd>
            </div>
          </dl>
          <p className="my-4 text-[13px] text-slate-600">
            Cada empresa usa uma chave própria. Defina as permissões e o teto diário na criação. A chave vale
            90 dias.
          </p>
          {(
            [
              ['Abrir consultas internas', '/admin/operacao/consultas', FileSearch],
              ['Fornecedores e tarifas', '/admin/planos?produto=consultas', SlidersHorizontal],
              ['Consumo e custos', '/admin/planos?produto=consultas&area=operacao', Wallet],
            ] as const
          ).map(([title, href, Icon]) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 border-t border-slate-100 py-3 text-sm font-medium text-blue-800 hover:underline"
            >
              <Icon size={16} />
              {title}
              <ArrowUpRight size={15} className="ml-auto" />
            </Link>
          ))}
        </section>
      </div>
      <details className={ui.card}>
        <summary className="cursor-pointer font-semibold text-blue-800">
          Testar CEP ou CNPJ sem cobrança
        </summary>
        <div className="pt-4">
          <IntelligenceFreePreview />
        </div>
      </details>
    </div>
  );
}
