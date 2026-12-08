import Link from 'next/link';
import {INTELLIGENCE_SERVICES} from '@/lib/intelligence/catalog';
export function IntelligenceDocs(){return <section id="consultas" className="min-w-0 break-words space-y-5 rounded-xl border border-current/15 p-5">
 <h2 className="text-xl font-semibold">API de Consultas e Pesquisa</h2>
 <p>Vendas e fornecedores pagos estão desativados nesta prévia. ViaCEP (endereço por CEP) e BrasilAPI (CNPJ) são fontes externas gratuitas, sem chave; o teste administrativo real fica na Sala de Manutenção. Serviços para clientes continuam sujeitos à habilitação e aos Créditos de Consulta. O custo da fonte não é o preço do serviço ConnectyHub.</p>
 <p>Crie sua conta e gere uma chave em Consultas e Pesquisa → Credenciais. A documentação é pública; consultas reais exigem produto habilitado e Créditos de Consulta.</p>
 <p>Autenticação: <code>Authorization: Bearer chi_...</code>. Escopos: <code>consultations:read</code>, <code>consultations:execute</code> e <code>batches:write</code>. A chave é exibida uma vez e pode ser revogada no painel.</p>
 <pre className="overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{`curl 'https://www.connectyhub.com.br/api/v1/intelligence/execute' \\
 -H 'Authorization: Bearer SUA_CHAVE' \\
 -H 'Content-Type: application/json' \\
 -H 'Idempotency-Key: sua-operacao-001' \\
 --data '{"serviceCode":"local.cpf.validate","input":{"cpf":"52998224725"},"sandbox":true}'`}</pre>
 <p>Base URL: https://www.connectyhub.com.br/api/v1/intelligence. Use sandbox explicitamente para testar sem fornecedor e sem débito. Na execução real, envie uma chave de idempotência estável e <code>maxCredits</code> com o orçamento aprovado. Repetir a chave com outra entrada gera conflito. Uma operação incerta permanece em conferência, sem execução automática adicional.</p>
 <ul className="list-inside list-disc space-y-1"><li>GET /services: catálogo público.</li><li>GET /credits/balance: saldo separado de consultas.</li><li>POST /quotes: orçamento por serviço e quantidade.</li><li>POST /execute: consulta unitária.</li><li>GET /requests/&#123;id&#125;: estado e resultado retido por 30 dias.</li><li>POST /batches: prévia, criação, início e cancelamento de listas CSV/XLSX.</li><li>GET /batches?id=…: exportação CSV; acrescente &amp;format=status para progresso.</li></ul>
 <p>Erros: 401 credencial ausente/inválida; 403 permissão; 402 saldo; 409 conflito/execução em andamento; 429 limite. Dados pessoais exigem finalidade e autorização conforme o serviço. Validação de formato e estimativas não comprovam identidade ou capacidade financeira.</p>
 <div className="overflow-auto"><table className="w-full text-left text-sm"><thead><tr><th>Serviço</th><th>Fonte</th><th>Disponibilidade</th><th>Campos</th><th>Créditos base</th></tr></thead><tbody>{INTELLIGENCE_SERVICES.map(s=><tr key={s.code} className="border-t border-current/10"><td className="py-2">{s.code}</td><td>{s.provider}</td><td>{s.provider==='local'?'Validação local':s.provider==='brasilapi'||s.provider==='viacep'?'Consulta pontual; sem lotes':s.code==='br.person.lookup'||s.code==='web.search'?'Conector preparado; pago desativado':'Em integração; somente sandbox'}</td><td>{s.requiredFields.join(', ')}</td><td>{s.baseCredits}</td></tr>)}</tbody></table></div>
 <p>Preços propostos; fontes externas dependem de habilitação e condições comerciais. Créditos de IA não cobrem consultas.</p>
 <Link className="text-blue-500 underline" href="/docs/api/intelligence/openapi.json">Baixar especificação OpenAPI</Link>
 </section>;}
