/** Authentication uses Meta's fixed copy-code template, never promotional text. */
export function authenticationTemplate(body: Record<string, unknown>) {
  const name = String(body.name ?? "").trim(), language = String(body.language ?? "pt_BR");
  if (!/^[a-z][a-z0-9_]{2,511}$/.test(name)) throw new Error("Nome do modelo inválido.");
  if (!["pt_BR", "en_US", "es"].includes(language)) throw new Error("Idioma inválido.");
  if (body.category !== "AUTHENTICATION" || body.format && body.format !== "text") throw new Error("Autenticação usa o formato de código da Meta.");
  if (body.text || body.signature || body.assetId || body.survey || body.actions || body.cardActions || (Array.isArray(body.buttons) && body.buttons.length)) throw new Error("Autenticação não aceita texto livre, mídia ou botões personalizados.");
  const minutes = body.codeExpirationMinutes ?? 10;
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > 90) throw new Error("Validade exibida: de 1 a 90 minutos.");
  if (body.securityRecommendation !== undefined && typeof body.securityRecommendation !== "boolean") throw new Error("Recomendação de segurança inválida.");
  return { name, language, category: "AUTHENTICATION", components: [
    { type: "BODY", add_security_recommendation: body.securityRecommendation !== false },
    { type: "FOOTER", code_expiration_minutes: minutes },
    { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: language === "pt_BR" ? "Copiar código" : language === "es" ? "Copiar código" : "Copy code" }] },
  ] };
}

export function authenticationCode(code: unknown, expiresAt: unknown, now = Date.now()) {
  if (typeof code !== "string" || !/^[A-Za-z0-9]{4,15}$/.test(code)) throw new Error("Código: de 4 a 15 letras ou números, sem espaços.");
  const expiry = typeof expiresAt === "string" ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(expiry) || expiry <= now || expiry > now + 90 * 60_000) throw new Error("Informe uma expiração futura de até 90 minutos.");
  return {code, expiresAt: new Date(expiry).toISOString()};
}

export function authenticationComponents(code: string) {
  return [{type: "body", parameters: [{type: "text", text: code}]}, {type: "button", sub_type: "url", index: "0", parameters: [{type: "text", text: code}]}];
}
