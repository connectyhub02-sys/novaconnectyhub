import "server-only";

import { requireClientCompanyAccess, type ClientCompany } from "@/lib/client-os/companies";
import { GatewayHttpError, type GatewayAuthContext } from "./gateway";

/**
 * The public Meta API acts on behalf of the person who created the key, with that person's current
 * role: panel services keep enforcing plan, contract and billing exactly as they do on screen.
 * A key whose creator left the company or is no longer owner/admin cannot act.
 */
export async function metaApiActor(auth: GatewayAuthContext, options: { publishing?: boolean } = {}): Promise<{ userId: string; company: ClientCompany }> {
  const userId = auth.apiKey.created_by;
  if (!userId) throw new GatewayHttpError(403, "key_owner_missing", "Esta chave não tem um responsável. Gere uma chave nova no painel, como proprietário ou administrador da empresa.");
  let company: ClientCompany;
  try {
    company = await requireClientCompanyAccess({ client: auth.client, userId, companyId: auth.apiClient.organization_id, publishing: options.publishing });
  } catch (error) {
    throw new GatewayHttpError(403, "key_owner_without_access", error instanceof Error && /contrat|plano|pagamento|assinatura/i.test(error.message) ? error.message : "Quem criou esta chave não tem mais acesso à empresa. Gere uma chave nova.");
  }
  if (!["owner", "admin"].includes(company.role)) throw new GatewayHttpError(403, "key_owner_not_admin", "Quem criou esta chave não é mais proprietário ou administrador da empresa. Gere uma chave nova.");
  return { userId, company };
}

/** Panel services report problems as plain errors meant for the person; the API shows them as 422. */
export async function panelCall<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (error) {
    if (error instanceof GatewayHttpError) throw error;
    const known = error as Error & { code?: unknown; status?: unknown };
    if (typeof known?.code === "string" && typeof known?.status === "number") throw new GatewayHttpError(known.status, known.code, known.message);
    const uncertain = Boolean((error as { uncertain?: unknown })?.uncertain);
    const message = error instanceof Error && error.message.length <= 400 ? error.message : "A operação não pôde ser concluída.";
    const wrapped = new GatewayHttpError(422, "operation_rejected", message);
    if (uncertain) Object.assign(wrapped, { uncertain: true });
    throw wrapped;
  }
}
