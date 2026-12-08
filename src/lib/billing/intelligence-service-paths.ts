const INTELLIGENCE_SERVICE_PREFIXES = [
  "/dashboard/consultas",
  "/api/dashboard/intelligence",
];

export function isIntelligenceServicePath(path: string): boolean {
  return INTELLIGENCE_SERVICE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}
