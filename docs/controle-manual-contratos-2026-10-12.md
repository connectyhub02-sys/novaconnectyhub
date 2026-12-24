# Controle manual de contratos — 12/10/2026

## Problema e correção

O controle administrativo desabilitava a ativação quando a versão personalizada já estava vinculada, mesmo com acesso expirado. O seletor e a API também impediam qualquer plano de catálogo quando existia histórico de contrato personalizado.

- Contrato vigente: botão **Liberar acesso do contrato**, prazo de 1 a 365 dias (padrão 30), motivo e auditoria. Não altera prazo financeiro, não quita fatura, não concede créditos. Repetição durante a mesma liberação retorna o prazo existente.
- Start/Pro/Scale selecionáveis. Troca transacional com idempotência, snapshot de preço e recursos do catálogo, créditos somente se marcados pelo admin, sem criação/envio de cobrança. Contrato antigo preservado no histórico; consulta e renovação deixam de aplicar suas condições quando o modo vigente é catálogo.
- Assinatura recorrente/Pix ativo, pagamento em processamento e cobrança externa atual impedem troca até conciliação. Tentativa rejeitada anterior ao contrato aceito fica no histórico; a ordenação existente do fulfillment impede que um pagamento antigo substitua o plano novo.
- Suspensões administrativas permanecem respeitadas. Restauração de APIs afeta somente pausas registradas pelo bloqueio financeiro, mantendo pausas manuais e revogações.

## Verificação

53 testes passaram em quatro suítes: ativação SQL, endpoint admin, contratos/topups e contrato financeiro SQL. TypeScript sem erros; lint sem erros (aviso preexistente de função não usada no customer-control).

Migration 0203 ensaiada no esquema real dentro de transação com ROLLBACK: liberação da Vision, repetição sem extensão, carteira/faturas invariáveis e troca para Start sem créditos. A troca foi desfeita no ensaio. Migration aplicada e registrada em supabase_migrations. Backup privado de esquema na VPS: /opt/connectyhub/app/releases/before-0203-schema.sql.

## Vision Business Group

Ativação real autorizada aplicada pelo RPC auditado em 12/10/2026 às 22h21 BRT. Contrato v1 preservado; acesso até **11/11/2026 às 22h21 BRT** (2026-11-12T01:21:29.672906Z). Resolver confirmou allowed=true, reason=admin_manual_access. Carteira e registros de cobrança comparados integralmente antes/depois: sem alteração. A assinatura financeira continua past_due; isso não significa quitação e não bloqueia a liberação administrativa vigente. Nenhum pagamento ou mensagem foi enviado.

Código e produção: `0fb345fe`, slot b/3131, fallback `5e61d212` no slot a/3130. Build completo, health 200, Inngest assinado 200/58 funções, endpoints administrativos anônimos 401. UI de produção no Chrome confirmou Vision como Ativo/Personalizado, saldo 127.001, prazo 11/11/2026, botão de liberação habilitado e Start/Pro/Scale selecionáveis. Não houve troca efetiva de plano da Vision.

## Auditoria dos nove botões — 24/12/2026 (publicada)

Base: versão em produção `b4075dfa`. Migration `0350_admin_customer_controls` aplicada e registrada. Release `3ed2cf36` no slot b. Único dado real alterado: o teto mensal de 1.000 saiu de Vision, Buffalo Mass, Guilherme Pilger e Pizzaria Macedo&Dias.

| Botão | Problema encontrado | Correção preparada |
|---|---|---|
| Ativar / Renovar | Conta bloqueada ficava ativa com a carteira travada; a lista oferecia planos avulsos como plano principal; podia sobrescrever a assinatura de um produto | Exige desbloqueio antes; só Start, Pro, Scale ou contrato; considera só a assinatura do plano |
| Dar dias grátis | Trocava o plano pago por teste | Recusa cliente pago e orienta Renovar; avisa se o teste está sem créditos |
| Enviar créditos de IA | Em empresa vinculada, o saldo ia para uma carteira que o consumo não usa | Vai para a carteira pagadora; repetição do mesmo pedido não duplica |
| Saldo de consultas | Nenhum | Sem alteração |
| Retirar créditos de IA | Usava o débito de consumo, recusado em conta bloqueada, vencida ou com teste expirado | `admin_remove_credits`: ajuste em qualquer situação, fora do consumo, preserva reservas, permite zerar |
| Bloquear / Desbloquear | Etapas sem conferência de erro; desbloqueio ativava compras não pagas e dizia "desbloqueado" com plano vencido | `admin_set_customer_access`: transação única, restaura a situação anterior e informa se o acesso segue parado |
| Limites | Teto mensal de 1.000 do teste continuava após a contratação e pode travar a API de IA e a IA da Meta | Removido na saída do teste e nas contas pagas que o herdaram, salvo limites definidos por administrador |

O erro agora aparece dentro da janela. A retirada é recusada se fosse disparar a recarga automática no cartão do cliente.

Pendências: Max não possui ação de retirar créditos (só enviar); os limites mensal e diário não se aplicam ao atendimento no WhatsApp. A tela com login ainda não foi conferida.
