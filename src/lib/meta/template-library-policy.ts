// Shared wire types and pure validation. No account credentials belong here.
export type LibraryButton = { type: string; text: string; url?: string; phone_number?: string };
export type LibraryTemplate = {
  id: string; name: string; language: string; category: string;
  topic?: string; usecase?: string; header?: string; header_format?: string; header_param_types?: string[];
  body: string; footer?: string; body_params?: string[]; body_param_types?: string[];
  buttons?: LibraryButton[];
};
export type AccountTemplate = {
  id: string; name: string; language: string; category: string; status: string;
  components: { type: string; text?: string; format?: string; buttons?: LibraryButton[] }[];
};
export type Connection = { phone_number_id: string; display_phone: string; verified_name: string };
export type SessionInfo = { email: string; administrative?: boolean; companies: { id: string; name: string }[] };
export class PreviewError extends Error {
  constructor(message: string, public status = 400, public uncertain = false) { super(message); }
}
export function assertLocalRequest(request: Request) {
  const url = new URL(request.url);
  const allowed = new Set(["localhost:3087", "127.0.0.1:3087"]);
  if (!allowed.has(url.host) || !allowed.has(request.headers.get("host") || "")) throw new PreviewError("Esta integração funciona apenas no localhost:3087.", 403);
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== url.origin) || (request.method !== "GET" && origin !== url.origin)) throw new PreviewError("Abra a integração pelo próprio localhost.", 403);
}
export function supportedTemplate(template: LibraryTemplate) {
  if (template.category !== "UTILITY") return "Este modelo exige um fluxo de autenticação ainda não disponível nesta prévia.";
  if (template.header_format && template.header_format !== "TEXT") return "Este modelo precisa de mídia no cabeçalho. A criação dele ainda não está disponível nesta prévia.";
  if (template.header_param_types?.some(type => type !== "TEXT")) return "Este modelo precisa de mídia ou parâmetros especiais no cabeçalho. A criação dele ainda não está disponível nesta prévia.";
  if ((template.header || "").includes("{{")) return "Este cabeçalho exige parâmetros adicionais ainda não disponíveis nesta prévia.";
  if (template.buttons?.some(button => !["URL", "PHONE_NUMBER", "QUICK_REPLY"].includes(button.type))) return "Este modelo usa recursos adicionais, como Flows ou catálogo. A criação dele ainda não está disponível nesta prévia.";
  return "";
}
export function creationPayload(template: LibraryTemplate, input: Record<string, unknown>) {
  const unsupported = supportedTemplate(template);
  if (unsupported) throw new PreviewError(unsupported);
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!/^[a-z][a-z0-9_]{0,511}$/.test(name)) throw new PreviewError("Use letras minúsculas, números e sublinhados no nome, começando por uma letra.");
  const inputs = Array.isArray(input.buttons) ? input.buttons : [];
  const expected = (template.buttons || []).filter(button => ["URL", "PHONE_NUMBER"].includes(button.type));
  if (inputs.length !== expected.length) throw new PreviewError("Preencha os dados de todos os botões.");
  const buttons = expected.map((button, index) => {
    const value = inputs[index];
    if (!value || typeof value !== "object") throw new PreviewError("Botão inválido.");
    if (button.type === "PHONE_NUMBER") {
      const phone = typeof value.phone === "string" ? value.phone.trim() : "";
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) throw new PreviewError("Informe o telefone com +, código do país e DDD, sem espaços.");
      return { type: "PHONE_NUMBER", phone_number: phone };
    }
    const base = typeof value.url === "string" ? value.url.trim() : "";
    const example = typeof value.example === "string" ? value.example.trim() : "";
    const isUrl = (text: string) => { try { const url = new URL(text); return url.protocol === "https:" && !!url.hostname && !url.username && !url.password && text.length <= 2000; } catch { return false; } };
    if (!isUrl(base) || /[{}]/.test(base.replace(/\{\{1\}\}$/, ""))) throw new PreviewError("Informe um endereço HTTPS. Se precisar de uma variável, use {{1}} no final.");
    const dynamic = base.endsWith("{{1}}");
    if (dynamic && (!isUrl(example) || /[{}]/.test(example) || !example.startsWith(base.slice(0, -5)) || example === base.slice(0, -5))) throw new PreviewError("Informe um link de exemplo completo, com a mesma base e um valor no lugar de {{1}}.");
    return { type: "URL", url: { base_url: base, ...(dynamic ? { url_suffix_example: example } : {}) } };
  });
  return { name, category: "UTILITY", language: template.language, library_template_name: template.name, ...(buttons.length ? { library_template_button_inputs: buttons } : {}) };
}
export const statusLabel = (status: string) => ({ APPROVED: "Aprovado", PENDING: "Em análise", REJECTED: "Rejeitado", PAUSED: "Pausado", DISABLED: "Desativado", IN_APPEAL: "Em recurso" }[status] || status || "Status não informado");
