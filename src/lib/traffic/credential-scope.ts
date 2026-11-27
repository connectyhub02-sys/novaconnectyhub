/** Application credentials are shared; account tokens and asset selections belong to one company. */
export const organizationTrafficCredentials = [
  "META_ACCESS_TOKEN", "META_AD_ACCOUNT_ID", "FACEBOOK_PAGE_ID", "FACEBOOK_PAGE_ACCESS_TOKEN", "INSTAGRAM_BUSINESS_ACCOUNT_ID",
  "GOOGLE_ADS_REFRESH_TOKEN", "GOOGLE_ADS_CUSTOMER_ID", "GOOGLE_ADS_LOGIN_CUSTOMER_ID", "GOOGLE_SEARCH_CONSOLE_SITE_URL",
  "GOOGLE_ANALYTICS_MEASUREMENT_ID", "GOOGLE_ANALYTICS_PROPERTY_ID", "GOOGLE_ADS_CONVERSION_ID",
] as const;

export function isolateOrganizationTrafficCredentials(shared: Map<string, string>, own: Map<string, string>) {
  const result = new Map(shared);
  for (const key of organizationTrafficCredentials) result.delete(key);
  for (const [key, value] of own) result.set(key, value);
  return result;
}
