'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowLeft,
  Building2,
  CarFront,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  FileCheck2,
  Globe2,
  History,
  Layers3,
  MapPinned,
  Phone,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Wallet,
  TestTube2,
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react';
import { consultationMoney, allowsCustomAmount, checkoutAmounts } from '@/lib/intelligence/money';
import { consultationCategories } from '@/lib/intelligence/catalog-presentation';
import { consultationFieldLabels, consultationErrorMessage } from '@/lib/intelligence/messages';
import type { overview } from '@/lib/intelligence/panel';
import { IntelligenceBatchPanel } from './intelligence-batch-panel';
import { isPanelReport } from '@/lib/intelligence/report-access';
import { ReportFields } from './consultation-report';
import {
  companySummary,
  COMPANY_PHONE_SERVICE,
  isCompanyPhoneReport,
  type PhoneCompanies,
} from '@/lib/intelligence/phone-companies';
import { PhoneCompanyPanel, type PhoneSearchState } from './phone-companies';
import styles from './consultations.module.css';
type Overview = Awaited<ReturnType<typeof overview>>;
type Service = Overview['catalog'][number] & { costBrl?: number | null; source?: string };
type Summary = Pick<Overview, 'catalog' | 'history'> & {
  unit?: { id: string; name: string };
  account?: { balance: number; checkedAt: string } | null;
};
type Receipt = {
  requestId: string;
  status: string;
  serviceCode: string;
  sandbox: boolean;
  creditsCharged: number;
  result: unknown;
  warnings?: string[];
  costBrl?: number;
  costEstimated?: boolean;
  sourceCheckedAt?: string;
  fromCache?: boolean;
};
type Commit = { price: number; key: string; unitId?: string };
const money = (n: number) => consultationMoney(n * 100);
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const icons = {
  empresas: Building2,
  veiculos: CarFront,
  pessoas_contatos: Phone,
  validacao_local: FileCheck2,
  enderecos: MapPinned,
  pesquisa_web: Globe2,
  credito_risco: ShieldCheck,
};
const groups: Record<string, string> = {
  ...consultationCategories,
  enderecos: 'Endereços e regiões',
  pessoas_contatos: 'Telefone e identidade',
};
const priority = [
  COMPANY_PHONE_SERVICE,
  'br.cpf.profile',
  'br.phone.records',
  'br.cpf.status',
  'br.cpf.companies',
  'br.phone.profile',
  'br.phone.operator',
  'br.address.ibge',
  'br.company.apibrasil',
  'br.vehicle.fipe',
  'br.identity.match',
  'local.phone.validate',
];
const dateText = (date: string) =>
  new Date(date).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const statuses: Record<string, string> = {
  completed: 'Concluída',
  processing: 'Em andamento',
  uncertain: 'Em conferência',
  failed: 'Falhou',
};
const movements: Record<string, string> = {
  purchase: 'Recarga',
  grant: 'Saldo concedido',
  reserve: 'Reserva temporária',
  debit: 'Consulta cobrada',
  release: 'Reserva liberada',
  refund: 'Estorno',
  adjustment: 'Ajuste',
};
const button =
  'rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:opacity-40';
const field = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900';
async function json<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(
    url,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' },
  );
  const data = await r.json();
  if (!r.ok) {
    const e = Error(consultationErrorMessage(data.error ?? 'Não foi possível concluir.'));
    e.name = data.error ?? 'Error';
    throw e;
  }
  return data;
}
export function IntelligenceConsole({ internal = false }: { internal?: boolean }) {
  const endpoint = internal ? '/api/admin/intelligence/workspace' : '/api/dashboard/intelligence';
  const [quickCode, setQuickCode] = useState('br.cpf.profile');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [data, setData] = useState<Overview | null>(null);
  const [tab, setTab] = useState('Consultar'),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState(''),
    [owned, setOwned] = useState(false);
  const [code, setCode] = useState(''),
    [input, setInput] = useState<Record<string, string>>({}),
    [purpose, setPurpose] = useState(''),
    [authorized, setAuthorized] = useState(false);
  const [result, setResult] = useState<Receipt | null>(null),
    [commit, setCommit] = useState<Commit | null>(null);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(''),
    [accepted, setAccepted] = useState(false),
    [returnTo, setReturnTo] = useState('');
  const [recharge, setRecharge] = useState<string>();
  const [companies, setCompanies] = useState<PhoneSearchState | null>(null);
  const companyRun = useRef(0);
  const purchaseKey = useRef(''),
    lock = useRef(false);
  const plan = data?.plans.find((p) => p.code === selectedPlan);
  const amounts = plan ? checkoutAmounts(plan, recharge) : null;
  const load = useCallback(async () => {
    try {
      const next = await json<Overview & Summary>(endpoint);
      setSummary(next);
      if (!internal) {
        setData(next);
        setAccepted(false);
        purchaseKey.current = '';
        window.dispatchEvent(new Event('connectyhub:billing-refresh'));
      }
      return next;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha de conexão.');
    }
  }, [endpoint, internal]);
  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(() => (active ? load() : undefined))
      .then((next) => {
        if (!next || !active) return;
        const p = new URLSearchParams(location.search),
          selected = p.get('service');
        if (selected && next.catalog.some((s) => s.code === selected && s.executable)) setCode(selected);
        if (p.get('tab') === 'historico') setTab('Histórico');
        if (internal) return;
        if (p.has('checkout')) {
          setSelectedPlan(p.get('checkout') ?? '');
          setTab('Saldo');
        }
        if (p.get('tab') === 'creditos') setTab('Saldo');
        const ret = p.get('returnTo') ?? sessionStorage.getItem('intelligence-return');
        if (ret?.startsWith('/dashboard/') && !ret.includes('\\')) {
          sessionStorage.setItem('intelligence-return', ret);
          setReturnTo(ret);
        }
      });
    return () => {
      active = false;
    };
  }, [load, internal]);
  const services: Service[] = (summary?.catalog ?? []).filter((s) => s.executable);
  const service = services.find((s) => s.code === code);
  const has = (s: Service) =>
    internal || Boolean(data?.wallet.hasAccess && data.wallet.allowedServiceCodes.includes(s.code));
  const price = (s: Service) =>
    internal
      ? (s.costBrl ?? 0)
      : Number(
          (
            s.baseCredits *
            (1 - (s.discountEligible ? (data?.wallet.serviceDiscounts[s.code] ?? 0) : 0) / 100)
          ).toFixed(6),
        ) / 100;
  const reportOptions = services.filter((s) => (isPanelReport(s.code) || s.code === COMPANY_PHONE_SERVICE) && has(s));
  const quick = reportOptions.find((s) => s.code === quickCode) ?? reportOptions[0];
  const rank = (s: Service) => (priority.includes(s.code) ? priority.indexOf(s.code) : 100);
  const term = fold(query.trim());
  const subset = services.filter(
    (s) =>
      (!owned || has(s)) &&
      fold(
        [
          s.name,
          s.description,
          groups[s.category],
          ...s.requiredFields.map((k) => consultationFieldLabels[k] ?? k),
        ].join(' '),
      ).includes(term),
  );
  const matches = subset
    .filter((s) => !category || category === s.category)
    .sort(
      (a, b) => Number(has(b)) - Number(has(a)) || rank(a) - rank(b) || a.name.localeCompare(b.name, 'pt-BR'),
    );
  const fields = service
    ? [...service.requiredFields, ...(service.optionalFields ?? [])].filter((f) => f !== 'purpose')
    : [];
  const needsPurpose =
    internal || service?.requiresAuthorization || service?.requiredFields.includes('purpose');
  const ready =
    service &&
    fields.every((f) => !service.requiredFields.includes(f) || input[f]?.trim()) &&
    fields.some((f) => input[f]?.trim());
  const balance = data?.wallet.availableCredits ?? 0;
  const phoneReport = isCompanyPhoneReport(code);
  const businessService = services.find((s) => s.code === COMPANY_PHONE_SERVICE && has(s));
  const businessReport =
    result?.serviceCode === COMPANY_PHONE_SERVICE && !result.sandbox
      ? (result.result as PhoneCompanies | null)
      : null;
  const unitId = internal ? summary?.unit?.id : data?.wallet.organizationId;
  const canReviewPhone =
    internal && phoneReport && service && has(service) && ready && authorized && !!purpose.trim() && !!unitId;
  function clearCompanies() {
    companyRun.current++;
    setCompanies(null);
  }
  async function checkCompanies(saved?: Receipt) {
    if (!unitId || (saved ? saved.sandbox || !isCompanyPhoneReport(saved.serviceCode) : !canReviewPhone))
      return;
    const run = ++companyRun.current;
    setCompanies({});
    try {
      const match = await json<PhoneCompanies>('/api/intelligence/phone-companies', {
        internal,
        unitId,
        serviceCode: saved?.serviceCode ?? code,
        ...(saved
          ? { requestId: saved.requestId }
          : { phone: input.phone, purpose, authorizationGranted: authorized }),
      });
      if (run === companyRun.current) setCompanies({ data: match });
    } catch (e) {
      if (run === companyRun.current)
        setCompanies({
          error:
            e instanceof Error && e.name === 'INTELLIGENCE_INPUT_INVALID'
              ? 'Confira o telefone com DDD. A busca complementar precisa de um número brasileiro válido.'
              : 'A busca de empresas está indisponível. Nenhuma consulta paga foi repetida.',
        });
    }
  }
  function choose(next = '') {
    clearCompanies();
    setCode(next);
    setInput({});
    setPurpose('');
    setAuthorized(false);
    setCommit(null);
    setError('');
    setResult(null);
    setPending(false);
    setTab('Consultar');
  }
  const checkingCompanies = !!companies && !companies.data && !companies.error;
  const companyPanel = companies && (
    <PhoneCompanyPanel
      search={companies}
      onSearch={
        !busy && !pending && !commit && services.some((s) => s.code === 'web.search' && has(s))
          ? (q) => {
              choose('web.search');
              setInput({ query: q });
            }
          : undefined
      }
    />
  );
  const exportReceipt =
    result && businessReport
      ? { ...result, result: companySummary(businessReport) }
      : result && !result.sandbox && companies?.data
        ? {
            ...result,
            result: {
              empresas_por_telefone: companySummary(companies.data),
              resultado_original: result.result,
            },
          }
        : result;
  const insufficient =
    service &&
    (!internal
      ? (commit?.price ?? price(service)) * 100 > balance + 1e-7
      : service.source === 'APIBrasil' && summary?.account && summary.account.balance < price(service));
  function go(next: string) {
    choose();
    setTab(next);
  }
  async function act(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir.');
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  async function quote() {
    if (!service || !ready) return;
    const unitPrice = internal
      ? price(service)
      : (await json<{ totalCredits: number }>(endpoint, { action: 'quote', serviceCode: code, quantity: 1 }))
          .totalCredits / 100;
    setCommit({ price: unitPrice, key: crypto.randomUUID(), unitId: summary?.unit?.id });
    if (canReviewPhone && (!companies || companies.error)) void checkCompanies();
  }
  async function execute(sandbox: boolean) {
    if (!service || !ready || (!sandbox && (!commit || pending))) return;
    const body = {
      action: 'execute',
      serviceCode: code,
      input,
      purpose,
      authorizationGranted: authorized,
      sandbox,
      idempotencyKey: commit?.key ?? crypto.randomUUID(),
      ...(internal
        ? { unitId: commit?.unitId ?? summary?.unit?.id, maxCostBrl: commit?.price }
        : { maxCredits: commit ? Number((commit.price * 100).toFixed(6)) : undefined }),
    };
    try {
      const receipt = await json<Receipt>(internal ? '/api/admin/intelligence/execute' : endpoint, body);
      setResult(receipt);
      if (!sandbox && !companies && phoneReport) void checkCompanies(receipt);
      setCommit(null);
      if (!sandbox) await load();
    } catch (e) {
      if (
        !sandbox &&
        (!(e instanceof Error) ||
          !e.name.startsWith('INTELLIGENCE_') ||
          /PENDING|CONFLICT|UNCERTAIN|UNAVAILABLE/.test(e.name))
      ) {
        setPending(true);
        await load();
        throw Error(
          'Não foi possível confirmar a conclusão. Confira o histórico antes de fazer uma nova consulta.',
        );
      }
      setCommit(null);
      throw e;
    }
  }
  async function purchase() {
    if (!plan?.enabled || !amounts || !accepted) return;
    purchaseKey.current ||= crypto.randomUUID();
    const response = await json<{ checkoutUrl: string }>('/api/dashboard/intelligence', {
      action: 'checkout',
      planCode: plan.code,
      amountBrl: recharge,
      planVersion: plan.updatedAt,
      requestId: purchaseKey.current,
      acceptedTerms: accepted,
      termsVersion: data?.termsVersion,
    });
    window.location.assign(response.checkoutUrl);
  }
  const tabs = internal ? ['Consultar', 'Histórico'] : ['Consultar', 'Histórico', 'Listas', 'Saldo'];
  const name = (c: string) => summary?.catalog.find((s) => s.code === c)?.name ?? c;
  const reset = () => {
    setQuery('');
    setCategory('');
    setOwned(false);
  };
  return (
    <div className={styles.root}>
      <header className={styles.hero}>
        <div>
          <div className={styles.brand}>
            <Layers3 size={16} />
            {internal ? 'Operação interna' : 'Ferramentas de IA'}
          </div>
          <h1>Consultas e pesquisa</h1>
          <p>
            {internal
              ? (summary?.unit?.name ?? 'ConnectyHub') + ' · Uso interno sem débito de clientes'
              : 'Pesquise um serviço, confira o preço e consulte os dados.'}
          </p>
        </div>
        <div className={styles.wallet}>
          <Wallet size={22} />
          <div>
            <small>{internal ? 'Saldo APIBrasil' : 'Saldo de consultas'}</small>
            <strong>
              {internal
                ? summary?.account
                  ? money(summary.account.balance)
                  : 'Indisponível'
                : data
                  ? consultationMoney(balance)
                  : '—'}
            </strong>
          </div>
          {internal ? (
            <button
              aria-label="Atualizar saldo"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await load();
                })
              }
            >
              <RefreshCw size={17} />
            </button>
          ) : (
            <button disabled={busy} onClick={() => go('Saldo')}>
              Adicionar saldo
            </button>
          )}
        </div>
      </header>
      <nav className={styles.nav} aria-label="Consultas">
        {tabs.map((t) => (
          <button key={t} disabled={busy} onClick={() => go(t)} aria-current={tab === t ? 'page' : undefined}>
            {t}
          </button>
        ))}
        {internal ? (
          <Link href="/admin/planos?produto=consultas">
            <SlidersHorizontal size={15} />
            Gerenciar serviços
          </Link>
        ) : (
          <Link href="/dashboard/whatsapp">
            Agentes <ArrowRight size={14} />
          </Link>
        )}
      </nav>
      {returnTo && (
        <Link className="text-blue-700 underline" href={returnTo}>
          Voltar à configuração do agente
        </Link>
      )}
      {error && (
        <div className={styles.alert} role="alert">
          {error} {!summary && <button onClick={() => void load()}>Tentar novamente</button>}
        </div>
      )}
      {!summary && !error && <p role="status">Carregando serviços…</p>}
      {summary && tab === 'Consultar' && !code && !result && (
        <>
          {quick && !query && !category && (
            <form
              className={styles.quick}
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                const value = new FormData(e.currentTarget).get('identifier');
                if (typeof value !== 'string' || !value.trim()) return;
                choose(quick.code);
                setInput({ [quick.requiredFields[0]]: value.trim() });
              }}
            >
              <div className={styles.brand}>
                <FileCheck2 size={16} />
                Consulta cadastral
              </div>
              <label>
                Tipo de relatório
                <select value={quick.code} onChange={(e) => setQuickCode(e.target.value)}>
                  {reportOptions.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} · {money(price(s))}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {quick.requiredFields[0] === 'cpf' ? 'CPF' : 'Telefone com DDD'}
                <input
                  key={quick.requiredFields[0]}
                  required
                  inputMode="tel"
                  maxLength={24}
                  name="identifier"
                  autoComplete="off"
                  placeholder={quick.requiredFields[0] === 'cpf' ? '000.000.000-00' : '(11) 90000-0000'}
                />
              </label>
              <button className={styles.primary} type="submit">
                Continuar <ArrowRight size={16} />
              </button>
              <small>Você confere a finalidade e o preço antes de autorizar a consulta.</small>
            </form>
          )}
          <div className={styles.bar}>
            <label className={styles.search}>
              <Search size={20} />
              <input
                aria-label="Buscar serviços"
                type="search"
                placeholder="Filtrar serviços por nome…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {!internal && (
              <select
                aria-label="Disponibilidade"
                value={owned ? 'mine' : 'all'}
                onChange={(e) => setOwned(e.target.value === 'mine')}
              >
                <option value="all">Disponíveis agora ({services.length})</option>
                <option value="mine">Nos meus pacotes ({services.filter(has).length})</option>
              </select>
            )}
            {internal && (
              <Link href="/admin/api-consultas">
                Consumo por canal <ArrowRight size={15} />
              </Link>
            )}
          </div>
          <div className={styles.split}>
            <aside className={styles.categories}>
              <h2>Categorias</h2>
              {['', ...Object.keys(icons).filter((k) => services.some((s) => s.category === k))].map((k) => {
                const Icon = icons[k as keyof typeof icons] ?? Layers3;
                return (
                  <button key={k} aria-pressed={category === k} onClick={() => setCategory(k)}>
                    <Icon size={17} />
                    {groups[k] ?? 'Todos os serviços'}
                    <span>{subset.filter((s) => !k || s.category === k).length}</span>
                  </button>
                );
              })}
            </aside>
            <section className={styles.list}>
              <header>
                <h2>
                  {term ? 'Resultados da busca' : (groups[category] ?? 'Serviços disponíveis')}{' '}
                  <span>{matches.length}</span>
                </h2>
                <small>{internal ? 'Custo estimado' : 'Preço por uso'}</small>
              </header>
              {!matches.length && (
                <div className={styles.panel}>
                  <h3>Nenhum serviço disponível com esses filtros</h3>
                  <button className={styles.primary} onClick={reset}>
                    Limpar filtros
                  </button>
                </div>
              )}
              {matches.map((s) => {
                const Icon = icons[s.category] ?? Search;
                return (
                  <button className={styles.item} key={s.code} onClick={() => choose(s.code)}>
                    <span className={styles.icon} data-kind={s.category}>
                      <Icon size={21} />
                    </span>
                    <span>
                      <strong>{s.name}</strong>
                      <span className={styles.desc}>{s.description}</span>
                    </span>
                    <span className={styles.price}>
                      {money(price(s))}
                      <small>{internal ? s.source : has(s) ? 'No seu pacote' : 'Ver pacotes'}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                );
              })}
            </section>
          </div>
        </>
      )}
      {tab === 'Consultar' && (service || result) && (
        <button className={styles.back} disabled={busy} onClick={() => choose()}>
          <ArrowLeft size={16} />
          Voltar aos serviços
        </button>
      )}
      {tab === 'Consultar' && service && !result && (
        <div className={styles.formGrid}>
          <section className={styles.panel}>
            <div className={styles.brand}>{groups[service.category]}</div>
            <h2>{service.name}</h2>
            <p>{service.description}</p>
            <fieldset disabled={busy || !!commit} className={styles.fields}>
              {fields.map((f) => {
                const meta = service.inputFields?.find((o) => o.name === f);
                return (
                  <label key={f}>
                    {meta?.label ?? consultationFieldLabels[f] ?? f}
                    {service.optionalFields?.includes(f) ? ' (opcional)' : ''}
                    <input
                      value={input[f] ?? ''}
                      autoComplete="off"
                      type={meta?.kind === 'date' ? 'date' : f === 'phone' ? 'tel' : 'text'}
                      placeholder={
                        (
                          {
                            cpf: '000.000.000-00',
                            phone: '(11) 90000-0000',
                            cep: '00000-000',
                            cnpj: '00.000.000/0000-00',
                            placa: 'ABC1D23',
                          } as Record<string, string>
                        )[f]
                      }
                      onChange={(e) => {
                        clearCompanies();
                        setInput({ ...input, [f]: e.target.value });
                        setError('');
                      }}
                    />
                  </label>
                );
              })}
              {needsPurpose && (
                <label>
                  Finalidade da consulta
                  <input
                    placeholder="Ex. Conferência de cadastro"
                    value={purpose}
                    onChange={(e) => {
                      clearCompanies();
                      setPurpose(e.target.value);
                    }}
                  />
                </label>
              )}
              {service.requiresAuthorization && (
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={authorized}
                    onChange={(e) => {
                      clearCompanies();
                      setAuthorized(e.target.checked);
                    }}
                  />
                  Tenho autorização para consultar esses dados.
                </label>
              )}
            </fieldset>
            {phoneReport && !internal && businessService && !commit && (
              <>
                <small>
                  O relatório inclui o cruzamento com CNPJs ativos. Para começar só pela base pública, escolha
                  a consulta abaixo e revise o preço.
                </small>
                <button
                  type="button"
                  className={styles.back}
                  disabled={busy}
                  onClick={() => {
                    const current = input.phone;
                    choose(COMPANY_PHONE_SERVICE);
                    setInput({ phone: current ?? '' });
                  }}
                >
                  <Building2 size={16} /> Empresas por telefone · {money(price(businessService))} se encontrar
                </button>
              </>
            )}
            {phoneReport && internal && has(service) && (
              <>
                <small>
                  A revisão confere empresas na base pública com e sem o nono dígito quando aplicável. Você
                  pode consultar só essa base antes de pagar.
                </small>
                {!commit && (!companies || companies.error) && (
                  <button
                    type="button"
                    className={styles.back}
                    disabled={busy || !canReviewPhone}
                    onClick={() => void checkCompanies()}
                  >
                    <Building2 size={16} /> Consultar empresas sem custo
                  </button>
                )}
                {companyPanel}
              </>
            )}
            {!commit && (
              <button
                className={styles.back}
                disabled={!ready || busy}
                onClick={() => void act(() => execute(true))}
              >
                <TestTube2 size={16} />
                Simular sem custo
              </button>
            )}
          </section>
          <aside className={styles.panel}>
            <div className={styles.brand}>{internal ? 'Uso interno' : 'Resumo da consulta'}</div>
            <h2>{money(commit?.price ?? price(service))}</h2>
            {!internal && code === COMPANY_PHONE_SERVICE && (
              <p>
                Uma cobrança por consulta com resultado, mesmo com vários CNPJs. Sem vínculo encontrado, o
                saldo fica intacto.
              </p>
            )}
            {internal ? (
              <p>Custo estimado · {service.source}. A carteira do cliente não será utilizada.</p>
            ) : (
              <p>
                Saldo disponível de {consultationMoney(balance)}.{' '}
                {commit &&
                  !insufficient &&
                  'Após a cobrança, restarão ' + money(balance / 100 - commit.price) + '.'}
              </p>
            )}
            {pending ? (
              <button className={styles.primary} onClick={() => go('Histórico')}>
                Abrir histórico
              </button>
            ) : !has(service) || insufficient ? (
              <>
                <p>
                  {!has(service)
                    ? 'Este serviço exige outro pacote.'
                    : internal
                      ? 'Saldo do fornecedor insuficiente.'
                      : 'Saldo insuficiente para esta consulta.'}
                </p>
                {!internal && (
                  <button className={styles.primary} onClick={() => go('Saldo')}>
                    Ver opções de saldo
                  </button>
                )}
              </>
            ) : commit ? (
              <>
                <p>
                  Confirme os dados ao lado.{' '}
                  {service.chargeOnNotFound
                    ? 'Uma consulta processada pode ser cobrada mesmo sem correspondência.'
                    : ''}
                </p>
                <button
                  className={styles.primary}
                  disabled={busy || checkingCompanies}
                  onClick={() => void act(() => execute(false))}
                >
                  {busy ? (
                    <>
                      <LoaderCircle className="animate-spin" size={16} />
                      Consultando…
                    </>
                  ) : (
                    'Confirmar consulta · ' + money(commit.price)
                  )}
                </button>
                <button className={styles.back} disabled={busy} onClick={() => setCommit(null)}>
                  Editar dados
                </button>
              </>
            ) : (
              <button
                className={styles.primary}
                disabled={
                  busy ||
                  !ready ||
                  !!(needsPurpose && !purpose.trim()) ||
                  (service.requiresAuthorization && !authorized)
                }
                onClick={() => void act(quote)}
              >
                Revisar consulta <ArrowRight size={16} />
              </button>
            )}
            {busy && <p role="status">Aguarde o retorno. Não feche a página.</p>}
          </aside>
        </div>
      )}
      {tab === 'Consultar' && result && (
        <section className={styles.panel}>
          <div className={styles.brand}>
            <CheckCircle2 size={17} />
            {result.sandbox ? 'Simulação · sem cobrança' : internal ? 'Uso interno' : 'Consulta realizada'}
          </div>
          <h2>{name(result.serviceCode)}</h2>
          <p>
            {result.sandbox
              ? 'Simulação sem consulta a fontes externas.'
              : internal
                ? result.costBrl == null
                  ? 'Uso interno sem débito de clientes'
                  : (result.costEstimated ? 'Custo estimado ' : 'Custo ') + money(result.costBrl)
                : 'Valor cobrado ' + consultationMoney(result.creditsCharged)}
            {result.sourceCheckedAt &&
              ' · ' +
                (result.fromCache ? 'Em cache desde ' : 'Consultado em ') +
                dateText(result.sourceCheckedAt)}
          </p>
          {result.warnings?.map((w) => (
            <p key={w}>{w}</p>
          ))}
          {!result.sandbox && isCompanyPhoneReport(result.serviceCode) && (
            <>
              {(result.result as { situacao?: string } | null)?.situacao === 'nada_consta' && (
                <strong>
                  A consulta original não encontrou cadastro. Confira a busca complementar abaixo.
                </strong>
              )}
              {companyPanel}
              {companies?.error && (
                <button className={styles.back} disabled={busy} onClick={() => void checkCompanies(result)}>
                  <RefreshCw size={15} /> Tentar novamente só a busca gratuita
                </button>
              )}
            </>
          )}
          <div className={styles.bar}>
            <strong>Relatório detalhado</strong>
            <button
              type="button"
              className={styles.primary}
              disabled={busy || (!result.sandbox && checkingCompanies)}
              onClick={() =>
                void act(async () => {
                  const { buildConsultationPdf } = await import('@/lib/intelligence/report-pdf');
                  const bytes = await buildConsultationPdf(name(result.serviceCode), exportReceipt ?? result);
                  const url = URL.createObjectURL(
                    new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
                  );
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = (result.sandbox ? 'simulacao-' : 'consulta-') + result.requestId + '.pdf';
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 30000);
                })
              }
            >
              <Download size={16} /> Baixar PDF
            </button>
          </div>
          {businessReport ? (
            <PhoneCompanyPanel search={{ data: businessReport }} standalone />
          ) : (
            <ReportFields data={result.result} expanded={isPanelReport(result.serviceCode)} />
          )}
          <div className={styles.bar}>
            <button className={styles.primary} onClick={() => choose()}>
              Nova consulta
            </button>
            {!result.sandbox && (
              <button
                className={styles.back}
                disabled={checkingCompanies}
                onClick={() => {
                  const url = URL.createObjectURL(
                    new Blob([JSON.stringify(exportReceipt, null, 2)], { type: 'application/json' }),
                  );
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'consulta-' + result.requestId + '.json';
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 5000);
                }}
              >
                <Download size={16} />
                Baixar resultado
              </button>
            )}
            {result.sandbox && service && (
              <button className={styles.back} onClick={() => setResult(null)}>
                Voltar aos dados
              </button>
            )}
          </div>
        </section>
      )}
      {summary && tab === 'Histórico' && (
        <section className={styles.list}>
          <header>
            <h2>
              <History size={19} />
              Últimas consultas
            </h2>
            <button
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await load();
                })
              }
            >
              <RefreshCw size={15} /> Atualizar
            </button>
          </header>
          {!summary.history.length && (
            <div className={styles.panel}>As consultas reais vão aparecer aqui.</div>
          )}
          {summary.history.map((h) => (
            <div key={h.id} className={styles.item}>
              <Clock3 size={18} />
              <span>
                <strong>{name(h.service_code)}</strong>
                <small>
                  {dateText(h.created_at)} · {statuses[h.status] ?? h.status}
                </small>
                {h.error_code && (
                  <p>
                    {h.status === 'uncertain'
                      ? 'Em conferência. Não repita a consulta.'
                      : consultationErrorMessage(h.error_code)}
                  </p>
                )}
              </span>
              {h.status === 'completed' && (
                <button
                  className={styles.back}
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      const r = await json<{ response: Receipt | null }>(
                        endpoint + '?requestId=' + encodeURIComponent(h.id),
                      );
                      if (!r.response) throw Error('O resultado expirou ou está indisponível.');
                      clearCompanies();
                      setResult(r.response);
                      void checkCompanies(r.response);
                      setTab('Consultar');
                    })
                  }
                >
                  Ver resultado <ChevronRight size={14} />
                </button>
              )}
            </div>
          ))}
        </section>
      )}
      {data && tab === 'Listas' && (
        <>
          <IntelligenceBatchPanel
            services={data.catalog}
            onChanged={async () => {
              await load();
            }}
          />
          <div className="space-y-2">
            {data.batches.map((b) => (
              <article key={b.id} className="rounded-lg border p-3">
                <p>
                  {b.service_code} · {b.status} · {b.processed}/{b.row_count}
                </p>
                {b.error_code && <p>{b.error_code}</p>}
                <div className="mt-2 flex flex-wrap gap-3">
                  {['draft', 'queued', 'paused'].includes(b.status) && (
                    <button
                      disabled={busy}
                      className={button}
                      onClick={() =>
                        void act(async () => {
                          await json('/api/dashboard/intelligence/batches', { action: 'start', id: b.id });
                          await load();
                        })
                      }
                    >
                      {b.status === 'paused' ? 'Retomar' : 'Iniciar'}
                    </button>
                  )}
                  {!['completed', 'cancelled'].includes(b.status) && (
                    <button
                      onClick={() =>
                        void act(async () => {
                          await json('/api/dashboard/intelligence/batches', { action: 'cancel', id: b.id });
                          await load();
                        })
                      }
                    >
                      Cancelar
                    </button>
                  )}
                  <a className="underline" href={'/api/dashboard/intelligence/batches?id=' + b.id}>
                    Exportar resultados
                  </a>
                </div>
              </article>
            ))}
          </div>
          <button onClick={() => void load()} className="underline">
            Atualizar progresso
          </button>
        </>
      )}
      {data && tab === 'Saldo' && (
        <section className="space-y-4">
          <p>O saldo de consultas é compartilhado pela equipe. Cancelar a renovação preserva o saldo pago.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {data.plans.map((p) => (
              <button
                className={
                  'rounded-xl border p-4 text-left ' + (selectedPlan === p.code ? 'border-blue-500' : '')
                }
                key={p.code}
                onClick={() => {
                  setSelectedPlan(p.code);
                  setRecharge(undefined);
                  purchaseKey.current = '';
                  setAccepted(false);
                }}
              >
                <strong>
                  {p.name} · {p.priceBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  {p.billingCycle === 'recurring' ? '/mês' : ''}
                </strong>
                <p>Saldo incluído de {consultationMoney(p.credits)}</p>
                <p className="text-xs">
                  {p.discountPercent > 0
                    ? p.discountPercent + '% de desconto no consumo elegível durante o período pago'
                    : ''}
                </p>
                <p className="mt-2 text-xs">
                  {p.serviceCodes.length}{' '}
                  {p.serviceCodes.length === 1 ? 'serviço incluído' : 'serviços incluídos'}
                </p>
                <p className="text-xs">{p.enabled ? 'Disponível' : 'Oferta em preparação'}</p>
              </button>
            ))}
          </div>
          {plan && (
            <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-500/5 p-4">
              <h3 className="font-semibold">{plan.name}</h3>
              <details className="text-sm">
                <summary className="cursor-pointer font-medium text-blue-700">
                  Conferir serviços incluídos ({plan.serviceCodes.length})
                </summary>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {plan.serviceCodes.map((code) => (
                    <li key={code}>{data.catalog.find((s) => s.code === code)?.name ?? code}</li>
                  ))}
                </ul>
              </details>
              {allowsCustomAmount(plan) && (
                <label className="block text-sm">
                  Valor da recarga (R$)
                  <input
                    className={field + ' mt-1 block w-full max-w-xs'}
                    inputMode="decimal"
                    value={recharge ?? plan.priceBrl.toFixed(2).replace('.', ',')}
                    aria-invalid={!amounts}
                    onChange={(e) => {
                      setRecharge(e.target.value);
                      setAccepted(false);
                      purchaseKey.current = '';
                    }}
                  />
                  <span className="mt-1 block text-xs">
                    Mínimo de {consultationMoney(plan.credits)}. A recarga vale para os serviços deste pacote.
                  </span>
                </label>
              )}
              {amounts ? (
                <p>
                  Você paga{' '}
                  <strong>
                    {amounts.priceBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </strong>{' '}
                  e recebe <strong>{consultationMoney(amounts.credits)}</strong> em saldo de consultas
                  {plan.billingCycle === 'recurring' ? ' por mês' : ''}.
                </p>
              ) : (
                <p role="alert" className="text-sm text-red-600">
                  Confira o valor mínimo e use até duas casas decimais.
                </p>
              )}
            </div>
          )}
          <label className="flex gap-2">
            <input
              type="checkbox"
              disabled={!amounts || !plan?.enabled}
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            Aceito o valor, os serviços e as condições{' '}
            {plan?.billingCycle === 'recurring'
              ? 'da assinatura com renovação mensal.'
              : 'da recarga avulsa.'}
          </label>
          <Link
            href="/consultas-e-pesquisa/termos"
            target="_blank"
            className="block text-sm text-blue-500 underline"
          >
            Ler condições do serviço e regras de cobrança
          </Link>
          <button
            className={button}
            disabled={busy || !accepted || !plan?.enabled || !amounts}
            onClick={() => void act(purchase)}
          >
            Continuar para pagamento
          </button>
          <Link href="/dashboard/minha-conta" className="block text-blue-500 underline">
            Gerenciar assinatura e renovação
          </Link>
          <h2 className="font-semibold">Extrato de consultas</h2>
          {data.ledger.map((e) => (
            <p key={e.id} className="border-t py-2 text-sm">
              {new Date(e.created_at).toLocaleString('pt-BR')} · {movements[e.entry_type] ?? e.entry_type}{' '}
              {e.service_code &&
                (data.catalog.find((s) => s.code === e.service_code)?.name ?? e.service_code)}{' '}
              · <strong>{consultationMoney(e.amount_credits)}</strong> · saldo{' '}
              {consultationMoney(e.balance_after_credits)}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
