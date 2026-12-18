import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import {
  cloudList,
  cloudRequest,
  officialSettings,
  type OfficialConnection,
  type MetaTemplate,
} from "./whatsapp-cloud";
import { invalidateOfficialTemplates } from "./template-cache";
import { metaRecord } from "./ads-leads-context";

export async function manageTemplate(
  client: SupabaseClient,
  connection: OfficialConnection,
  action: "template" | "edit_template" | "delete_template",
  id: string,
  body: Record<string, unknown>,
) {
  if (
    !/^\d{5,30}$/.test(id) ||
    connection.status !== "connected" ||
    !connection.permissions?.includes("whatsapp_business_management")
  )
    throw new Error("Verifique o modelo e a permissão de gestão do número.");
  const config = await officialSettings(client);
  const token = decryptCredentialValue(connection.encrypted_token);
  const path = connection.waba_id + "/message_templates";
  // Never call an arbitrary Graph node supplied by the caller. A WABA may share a token with other businesses.
  const models = await cloudList<MetaTemplate>(config, token, path, {
    fields: "id,name,language,category,status,components",
  });
  const template = models.find((row) => row.id === id);
  if (!template) throw new Error("Este modelo não pertence à conta de WhatsApp selecionada.");
  if (action === "template") return template;
  let result;
  if (action === "delete_template") {
    if (body.name !== template.name) throw new Error("O nome do modelo não confere.");
    result = await cloudRequest<{ success: boolean }>(
      config,
      token,
      path,
      undefined,
      { name: template.name, hsm_id: id },
      [],
      true,
    );
  } else {
    const components = body.components;
    if (
      !Array.isArray(components) ||
      !components.length ||
      components.length > 10 ||
      !components.some((c) => metaRecord(c).type === "BODY") ||
      components.some(
        (c) =>
          !["HEADER", "BODY", "FOOTER", "BUTTONS", "CAROUSEL", "LIMITED_TIME_OFFER"].includes(
            String(metaRecord(c).type),
          ),
      )
    )
      throw new Error("Envie os componentes completos do modelo, incluindo o corpo.");
    result = await cloudRequest<{ success: boolean }>(config, token, id, { components });
  }
  if (result.success !== true)
    throw Object.assign(
      new Error("A Meta ainda não confirmou a alteração. Confira o modelo antes de repetir."),
      { uncertain: true },
    );
  const warning = await invalidateOfficialTemplates(
    client,
    connection.waba_id,
    connection.organization_id,
  ).then(
    () => null,
    () => "A alteração foi aceita. A lista de modelos ainda pode estar desatualizada.",
  );
  return { id, name: template.name, language: template.language, success: true, action, warning };
}
