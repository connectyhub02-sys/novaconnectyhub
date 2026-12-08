type Metadata = Record<string, unknown>;
const format = (value: unknown) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 }).format(Number(value ?? 0));

export function buildConsultationCreditNotice(input: { eventType: string; amountBrl: number; metadata: Metadata }, customer: string) {
  const m = input.metadata;
  const url = String(m.consultation_dashboard_url ?? "/dashboard/consultas");
  const credits = format(m.consultation_credit_amount);
  const balance = m.consultation_balance_after != null
    ? ` Saldo de consulta após esta liberação: ${format(m.consultation_balance_after)} créditos.` : "";
  const separate = " Os Créditos de Consulta são separados dos créditos de IA.";
  if (input.eventType === "consultation_credits_granted") {
    return `${customer}, a equipe ConnectyHub adicionou ${credits} Créditos de Consulta à sua conta.${balance}${separate} Confira o saldo e use em ${url}.`;
  }
  if (input.eventType === "payment_approved") {
    const amount = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(input.amountBrl);
    return `${customer}, seu pagamento de ${amount} foi confirmado e ${credits} Créditos de Consulta foram adicionados à sua conta.${balance}${separate} Confira em ${url}.`;
  }
  if (input.eventType === "payment_refunded") return `${customer}, o estorno do pagamento de Créditos de Consulta foi confirmado. Confira o saldo atualizado e o histórico em ${url}.`;
  if (input.eventType === "payment_canceled") return `${customer}, o pagamento de Créditos de Consulta foi cancelado. Confira os detalhes em ${url}.`;
  const checkout = String(m.checkout_public_url ?? m.checkout_url ?? url);
  if (input.eventType === "payment_rejected") return `${customer}, o pagamento de Créditos de Consulta não foi aprovado. Nenhum crédito desta compra foi liberado. Confira em ${checkout}.`;
  if (["payment_pending", "subscription_pending", "checkout_payment_started"].includes(input.eventType)) return `${customer}, a compra de ${credits} Créditos de Consulta aguarda confirmação do pagamento. Os créditos serão liberados após a aprovação. Acompanhe em ${checkout}.`;
  return `${customer}, houve uma atualização em Consultas e Pesquisa. Confira os detalhes em ${url}.`;
}
