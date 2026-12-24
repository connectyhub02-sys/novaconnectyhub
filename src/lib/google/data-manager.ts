/** Google takes customer lists and paid sales only through its Data Manager, under a permission of its own. */
export const dataManagerScope = "https://www.googleapis.com/auth/datamanager";
export type DataManagerState = "ready" | "authorize" | "pending";
/** Until Google verifies the permission, only ConnectyHub's own company may ask for it. */
export function dataManagerAvailable(platform: boolean, env: Record<string, string | undefined> = process.env) {
  return platform || env.GOOGLE_DATA_MANAGER_ENABLED === "true";
}
/** Nobody gets the permission without passing the check above, so holding it is what counts. */
export const dataManagerGranted = (scopes: string[]) => scopes.includes(dataManagerScope);
export function dataManagerState(scopes: string[], platform: boolean, env: Record<string, string | undefined> = process.env): DataManagerState {
  return dataManagerGranted(scopes) ? "ready" : dataManagerAvailable(platform, env) ? "authorize" : "pending";
}
