type Integration = {
  id: string;
  organization_id: string;
  metadata: Record<string, unknown> | null;
  workspace?: { status: string; purpose: string | null } | null;
};

/** Discovery inventories do not authorize delivery of customer data. */
export function findMetaWebhookIntegration<T extends Integration>(rows: T[], assetId: string, eventType?: string): T | null {
  const matches = rows.filter(({ metadata }) => {
    if (!metadata) return false;
    return ["facebook_page_id", "instagram_business_id", "ad_account_id"].some((key) => {
      const selectedKey = `selected_${key}`;
      // An explicit deselection must not resurrect a legacy selection.
      const value = Object.hasOwn(metadata, selectedKey) ? metadata[selectedKey] : metadata[key];
      return typeof value === "string" && value.trim() === assetId;
    });
  });
  if (matches.length <= 1) return matches[0] ?? null;

  // A review pilot may still have the same test assets as a live business.
  // Only a verified social subscription can supersede that specific duplicate.
  const instagram = eventType === "meta.instagram.messaging" || eventType === "meta.instagram.comments";
  const page = eventType === "meta.page.messaging" || eventType === "meta.page.feed";
  if (!instagram && !page) return null;

  const key = instagram ? "selected_instagram_business_id" : "selected_facebook_page_id";
  if (matches.some(row => !row.workspace || row.metadata?.[key] !== assetId)) return null;
  const owners = matches.filter(row => row.workspace?.purpose !== "meta_app_review");
  if (owners.length !== 1) return null;
  const owner = owners[0];
  const pageId = owner.metadata?.selected_facebook_page_id;
  if (owner.workspace?.status !== "active" || !pageId || owner.metadata?.review_pilot) return null;
  if (matches.some(row => row !== owner &&
    (!row.metadata?.review_pilot || row.metadata.selected_facebook_page_id !== pageId))) return null;
  const activation = owner.metadata?.webhook_activation as { ok?: boolean; pageId?: string } | undefined;
  return activation?.ok === true && activation.pageId === pageId ? owner : null;
}
