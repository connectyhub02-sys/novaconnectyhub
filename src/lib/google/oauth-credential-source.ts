/** Select one OAuth client pair; never mix a dedicated ID with a shared secret. */
export function googleOAuthCredentialSource(hasDedicatedClientId: boolean) {
  return hasDedicatedClientId
    ? { integrationId: "google-ads", clientId: "GOOGLE_ADS_CLIENT_ID", clientSecret: "GOOGLE_ADS_CLIENT_SECRET" }
    : { integrationId: "youtube", clientId: "YOUTUBE_CLIENT_ID", clientSecret: "YOUTUBE_CLIENT_SECRET" };
}
