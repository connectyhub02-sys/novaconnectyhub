import inventory from "./inventory.json";
import news from "./news.json";
import { clientSectionLabel, panelNavigation } from "@/lib/ui/panel-navigation";

export type PanelPage = { removed: boolean; title: string; apiReferences: string[]; stamp: string };
export type PanelNews = { date: string; path: string; title: string; detail: string; client?: string };
/** What is kept from each release to find out what changed in the next one. */
export type PanelMarks = Record<string, { label: string; stamp: string }>;
export type PanelChange = { path: string; label: string; before?: string };
export type PanelChanges = { added: PanelChange[]; removed: PanelChange[]; renamed: PanelChange[]; edited: PanelChange[] };

const source = inventory as { pages: Record<string, PanelPage>; routes: Record<string, string[]> };
export const panelNews: PanelNews[] = news;
export const panelVersion = () => process.env.VERCEL_GIT_COMMIT_SHA?.trim() || null;

const described = (path: string, page: PanelPage) => {
  const menu = panelNavigation[path];
  return { ...page, title: menu?.label ?? page.title, group: menu?.group ?? null, aliases: menu?.aliases ?? null };
};
/** Menus such as Publicações and Calendário share one file, /redes-sociais/[area]. */
function sharedPage(path: string) {
  const parts = path.split("/");
  return Object.entries(source.pages).find(([model]) => {
    const pieces = model.split("/");
    return model.includes("[") && pieces.length === parts.length && pieces.every((p, i) => p.startsWith("[") || p === parts[i]);
  })?.[1];
}
export function panelPages() {
  const pages = Object.fromEntries(Object.entries(source.pages).map(([path, page]) => [path, described(path, page)]));
  for (const path of Object.keys(panelNavigation)) {
    const shared = pages[path] ? undefined : sharedPage(path);
    if (shared) pages[path] = described(path, shared);
  }
  return pages;
}
export const panelRoutes = () => source.routes;

export function panelMarks(): PanelMarks {
  return Object.fromEntries(Object.entries(panelPages()).filter(([, page]) => !page.removed)
    .map(([path, page]) => [path, { label: page.title || path, stamp: page.stamp }]));
}

export function comparePanels(before: PanelMarks, after: PanelMarks): PanelChanges {
  const changes: PanelChanges = { added: [], removed: [], renamed: [], edited: [] };
  for (const [path, page] of Object.entries(after)) {
    const old = before[path];
    if (!old) changes.added.push({ path, label: page.label });
    else if (old.label !== page.label) changes.renamed.push({ path, label: page.label, before: old.label });
    else if (old.stamp !== page.stamp) changes.edited.push({ path, label: page.label });
  }
  for (const [path, page] of Object.entries(before)) if (!after[path]) changes.removed.push({ path, label: page.label });
  return changes;
}

/**
 * What the clone Eliane may know about the panel. Client screens only: nothing from the administration,
 * no totals, customers, versions or provider names, because she repeats this to people outside.
 */
export function clientPanelGuide(limit = 3900) {
  const groups = new Map<string, string[]>();
  for (const [path, page] of Object.entries(panelPages())) {
    if (!path.startsWith("/dashboard") || page.removed || !page.group) continue;
    const group = clientSectionLabel(page.group);
    groups.set(group, [...(groups.get(group) ?? []), `${page.title} (${path})`]);
  }
  const text = [
    "COMO O PAINEL DO CLIENTE ESTÁ HOJE",
    "Este é o mapa atual. Se outro texto indicar um menu diferente, vale este. Alguns itens dependem do plano, do ramo ou do que a empresa conectou: se a pessoa não encontrar, confirme com um humano em vez de insistir.",
    ...[...groups].map(([group, items]) => `${group}: ${items.join("; ")}.`),
    "Os endereços entre parênteses vêm depois de www.connectyhub.com.br e pedem login.",
    "",
    "COMO ORIENTAR",
    "A pessoa faz no próprio painel: cadastro, empresa, agente, WhatsApp, catálogo. Você mostra o próximo passo, sem prometer que a equipe fará por ela.",
    "Start, Pro e Scale incluem loja, publicação e agendamento nas redes conectadas. Não ofereça produção ou edição por encomenda nem assinatura separada para publicar. Consultas em reais, anúncios e mensagens oficiais tarifadas têm cobrança própria. Não anuncie limites em simulação.",
    "Número já cadastrado: pode reconhecer e orientar o login. Nome parecido é só possibilidade e precisa de confirmação.",
    "Caso de cliente só pode ser citado se estiver escrito no seu conhecimento. Nunca invente resultado nem fale de outro cliente.",
    "",
    "NOVIDADES PARA O CLIENTE",
  ];
  let guide = text.join("\n");
  for (const item of panelNews) {
    if (!item.client) continue;
    const line = `\n- ${item.client}`;
    if (guide.length + line.length > limit) break;
    guide += line;
  }
  return guide;
}
