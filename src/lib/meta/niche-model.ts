/** "Pizzaria e delivery" → "Pizzaria"; "Outra atividade / atendimento geral" → "Outra atividade". */
export function nicheKeyword(label: string) {
  return label.split(/ e | \/ |,/)[0].trim();
}
/** Meta's public Ad Library, active ads in Brazil with this keyword. Opens on facebook.com; we never scrape it. */
export function adLibraryUrl(q: string, country = "BR") {
  return `https://www.facebook.com/ads/library/?${new URLSearchParams({ active_status: "active", ad_type: "all", country, q: q.slice(0, 80), search_type: "keyword_unordered", media_type: "all" })}`;
}
/** Ad Library page of one advertiser's Page. */
export function adLibraryPageUrl(pageId: string, country = "BR") {
  if (!/^\d{3,30}$/.test(pageId)) throw Error("Página inválida.");
  return `https://www.facebook.com/ads/library/?${new URLSearchParams({ active_status: "active", ad_type: "all", country, view_all_page_id: pageId, search_type: "page", media_type: "all" })}`;
}
