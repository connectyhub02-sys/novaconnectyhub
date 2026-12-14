import type { ReactNode } from "react";

// Sem sanfona: os indicadores completos ficam sempre visíveis no Início.
export function DashboardDetails({ children }: { children: ReactNode }) {
  return (
    <section className="ch-home-details">
      <h2 className="text-sm font-semibold text-slate-900">Indicadores e relatórios completos</h2>
      <div className="pt-4">{children}</div>
    </section>
  );
}
