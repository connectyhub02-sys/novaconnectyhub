import Link from "next/link";

export function AdminClientsTabs({ active }: { active: "contas" | "respostas" }) {
  return <nav aria-label="Clientes" className="ch-context-tabs mb-4">
    <Link href="/admin/clientes" aria-current={active === "contas" ? "page" : undefined} className="ch-context-tab">Contas</Link>
    <Link href="/admin/clientes/respostas" aria-current={active === "respostas" ? "page" : undefined} className="ch-context-tab">Como atendem</Link>
  </nav>;
}
