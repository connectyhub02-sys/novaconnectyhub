export const MERCHANT_STORE_CONSENT = "merchant-store-v1";
export const MERCHANT_MCA_ID = "5919658312";
export function merchantStoreAlias(org: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(org)) throw new Error("Organização inválida.");
  return `connectyhub-${org.toLowerCase()}`;
}
export function merchantStoreFilter(org: string) {
  return `relationship(providerId = ${MERCHANT_MCA_ID} AND accountIdAlias = "${merchantStoreAlias(org)}" AND service(type = "ACCOUNT_AGGREGATION"))`;
}
export function merchantStoreCreation(org: string, name: string, email: string) {
  const cleanName = name.trim();
  if (cleanName.length < 2 || cleanName.length > 100 || /[\x00-\x1f]/.test(cleanName)) throw new Error("Revise o nome comercial da loja (2 a 100 caracteres).");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Confirme o e-mail da sua conta antes de criar a loja Merchant.");
  const provider = `providers/${MERCHANT_MCA_ID}`;
  return {
    account: { accountName: cleanName, timeZone: { id: "America/Sao_Paulo" }, languageCode: "pt-BR" },
    user: [{ userId: email, user: { accessRights: ["ADMIN"] }, verificationMailSettings: { verificationMailMode: "SEND_VERIFICATION_MAIL" } }],
    service: [{ provider, accountAggregation: {} }],
    setAlias: [{ provider, accountIdAlias: merchantStoreAlias(org) }],
  };
}
