/** Google Ads refusals in plain Portuguese (pure code). */
export type GoogleAdsIssue = { code: string; message: string; field: string; operation: number | null };
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const list = (v: unknown) => Array.isArray(v) ? v.map(rec) : [];

const texts: Record<string, string> = {
  BUDGET_BELOW_PER_DAY_MINIMUM: "A verba por dia está abaixo do mínimo do Google para este tipo de campanha.",
  BUDGET_AMOUNT_TOO_SMALL: "A verba por dia é pequena demais para o Google aceitar.",
  LEAD_FORM_MISSING_AGREEMENT: "Falta aceitar os termos de formulário no Google Ads. Abra uma campanha no Google Ads, escolha Recursos → Formulário de lead e aceite os termos uma vez.",
  CUSTOMER_NOT_ENABLED: "A conta do Google Ads não está ativa. Conclua o cadastro no Google.",
  CUSTOMER_NOT_FOUND: "Conta do Google Ads não encontrada. Escolha a conta de novo na Central Google.",
  USER_PERMISSION_DENIED: "O login do Google conectado não tem permissão de edição nesta conta de anúncios.",
  ACTION_NOT_PERMITTED: "O Google não liberou esta ação para a conta conectada.",
  METRIC_ACCESS_DENIED: "O Google não libera este dado para a plataforma.",
  DEVELOPER_TOKEN_NOT_APPROVED: "Este recurso depende de uma liberação maior do Google para a plataforma.",
  CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION: "Este recurso depende de uma liberação maior do Google para a plataforma.",
  RESOURCE_EXHAUSTED: "O limite de consultas do Google foi atingido agora. Tente de novo em alguns minutos.",
  RESOURCE_TEMPORARILY_EXHAUSTED: "O limite de consultas do Google foi atingido agora. Tente de novo em alguns minutos.",
  DUPLICATE_CAMPAIGN_NAME: "Já existe uma campanha com este nome. Mude o nome.",
  DUPLICATE_ADGROUP_NAME: "Já existe um grupo com este nome nesta campanha.",
  DUPLICATE_NAME: "Já existe um item com este nome. Mude o nome.",
  POLICY_FINDING: "O texto ou a página bate em uma política de anúncios do Google. Revise o texto apontado.",
  POLICY_VIOLATION: "O conteúdo bate em uma política de anúncios do Google. Revise o texto apontado.",
  POLICY_ERROR: "O conteúdo bate em uma política de anúncios do Google. Revise o texto apontado.",
  KEYWORD_TEXT_TOO_LONG: "Uma palavra-chave passou de 80 letras.",
  KEYWORD_HAS_TOO_MANY_WORDS: "Uma palavra-chave passou de 10 palavras.",
  KEYWORD_HAS_INVALID_CHARS: "Uma palavra-chave tem símbolos que o Google não aceita.",
  TOO_LONG: "Um texto passou do tamanho aceito pelo Google.",
  NOT_ENOUGH_HEADLINE_ASSET: "Faltam títulos: envie pelo menos 3.",
  NOT_ENOUGH_LONG_HEADLINE_ASSET: "Falta o título longo.",
  NOT_ENOUGH_DESCRIPTION_ASSET: "Faltam descrições: envie pelo menos 2.",
  NOT_ENOUGH_BUSINESS_NAME_ASSET: "Falta o nome da empresa.",
  NOT_ENOUGH_MARKETING_IMAGE_ASSET: "Falta uma imagem deitada.",
  NOT_ENOUGH_SQUARE_MARKETING_IMAGE_ASSET: "Falta uma imagem quadrada.",
  NOT_ENOUGH_LOGO_ASSET: "Falta o logotipo quadrado.",
  IMAGE_TOO_SMALL: "Uma imagem é pequena demais para o Google. Use uma imagem maior.",
  ASPECT_RATIO_NOT_ALLOWED: "Uma imagem está em proporção que o Google não aceita.",
  INVALID_FINAL_URL: "O endereço da página de destino não é válido.",
  FINAL_URL_REQUIRED: "Informe a página de destino do anúncio.",
  MISSING_MERCHANT_ID: "Conecte o Merchant Center para anunciar os produtos no Shopping.",
  INVALID_MERCHANT_ID: "O Merchant Center não está vinculado a esta conta do Google Ads.",
  CANNOT_MODIFY_REMOVED_CAMPAIGN: "Esta campanha foi removida no Google e não pode mais ser alterada.",
  CONCURRENT_MODIFICATION: "O Google estava processando outra mudança. Tente de novo em instantes.",
  CUSTOMER_NOT_ALLOWLISTED_FOR_THIS_FEATURE: "O Google não liberou este recurso para a conta.",
  MISSING_CONVERSION_TRACKING: "Este tipo de lance precisa de uma conversão ativa. Configure em Conversões.",
};
/** Seconds Google asks to wait, or 0. */
export const retryAfter = (message: string) => Number(/Retry in (\d+) seconds/i.exec(message)?.[1] ?? 0);
export function googleAdsIssues(body: unknown): GoogleAdsIssue[] {
  const error = rec(rec(Array.isArray(body) ? body[0] : body).error);
  const all = list(error.details).flatMap(d => list(d.errors)), chained = (e: Record<string, unknown>) => rec(e.errorCode).mutateError === "RESOURCE_NOT_FOUND";
  // One refused item makes Google repeat "not found" for everything that pointed to it.
  return (all.some(e => !chained(e)) ? all.filter(e => !chained(e)) : all).map(e => {
    const [code] = Object.values(rec(e.errorCode)).map(String), path = list(rec(e.location).fieldPathElements);
    const trigger = rec(e.trigger), minimum = Number(rec(rec(e.details).budgetPerDayMinimumErrorDetails).budgetPerDayMinimumMicros);
    const value = typeof trigger.stringValue === "string" ? trigger.stringValue.slice(0, 80) : "";
    const finding = list(rec(rec(e.details).policyFindingDetails).policyTopicEntries).map(t => String(t.topic ?? "")).filter(Boolean).join(", ");
    let message = texts[code ?? ""] ?? String(e.message ?? "O Google recusou a operação.");
    const wait = /EXHAUSTED/.test(code ?? "") ? retryAfter(String(e.message ?? "")) : 0;
    if (wait > 1800) message = `O limite diário de consultas da ConnectyHub no Google acabou. Ele volta em cerca de ${Math.ceil(wait / 3600)} hora${wait > 3600 ? "s" : ""}. As campanhas que já estão no Google continuam rodando.`;
    if (/personalized advertising/i.test(String(rec(rec(e.details).policyViolationDetails).externalPolicyDescription ?? ""))) message = "O Google trata este assunto como sensível (saúde, gestação, família) e não aceita o texto. Troque ou tire o item apontado.";
    if (minimum > 0) message = `O Google exige no mínimo ${(minimum / 1e6).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} por dia neste tipo de campanha.`;
    if (finding) message += ` Assunto: ${finding}.`;
    if (value) message += ` ("${value}")`;
    return { code: code ?? "", message, field: path.map(p => String(p.fieldName ?? "")).join("."), operation: path[0]?.index === undefined ? null : Number(path[0].index) };
  });
}
/** One sentence with up to three different problems. */
export function googleAdsMessage(body: unknown, status: number) {
  const messages = [...new Set(googleAdsIssues(body).map(i => i.message))].slice(0, 3);
  if (messages.length) return messages.join(" ").slice(0, 460);
  if (status === 401) return "A autorização do Google expirou. Reconecte o Google desta empresa.";
  if (status === 429) return texts.RESOURCE_EXHAUSTED;
  if (status >= 500) return "O Google Ads não respondeu agora. Tente de novo em instantes.";
  return "O Google Ads recusou a operação.";
}
