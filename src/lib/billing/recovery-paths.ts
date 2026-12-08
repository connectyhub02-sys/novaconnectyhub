export function isBillingRecoveryPath(path: string) {
  return isClientBillingRecoveryPage(path) || ["/api/dashboard/intelligence", "/api/dashboard/billing", "/api/dashboard/meus-produtos"]
    .some((prefix) => path === prefix || path.startsWith(prefix + "/"))
    || ["/api/dashboard/account", "/api/dashboard/account/security", "/api/dashboard/notification-sender", "/api/dashboard/infrastructure"].includes(path);
}

export function isClientBillingRecoveryPage(path: string) {
  return ["/dashboard/consultas", "/dashboard/meus-videos", "/dashboard/conhecer", "/dashboard/planos", "/dashboard/meus-produtos", "/dashboard/minha-conta", "/dashboard/infraestrutura"].some(prefix => path === prefix || path.startsWith(prefix + "/"));
}
