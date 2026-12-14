import { ConnectyLogo } from "@/components/brand/connecty-logo";
import { cn } from "@/lib/utils";

type InfinityLoaderProps = {
  eyebrow?: string;
  label?: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const infinityPath = "M40 40C40 18 62 18 80 40C98 62 120 62 120 40C120 18 98 18 80 40C62 62 40 62 40 40";

export function InfinityMark({ size = "md", className }: Pick<InfinityLoaderProps, "size" | "className">) {
  const sizeClass = size === "sm" ? "h-4 w-8" : size === "lg" ? "h-24 w-48" : "h-16 w-32";

  return (
    <span className={cn("connecty-infinity-mark", sizeClass, className)} aria-hidden="true">
      <svg viewBox="0 0 160 80" className="h-full w-full">
        <path className="connecty-infinity-track" d={infinityPath} pathLength={100} />
        <path className="connecty-infinity-trace" d={infinityPath} pathLength={100} />
        <path className="connecty-infinity-trace connecty-infinity-trace-alt" d={infinityPath} pathLength={100} />
        <circle className="connecty-infinity-core" cx="80" cy="40" r="3.5" />
      </svg>
    </span>
  );
}

export function InfinityLoader({
  eyebrow = "ConnectyHub OS",
  label = "Carregando seu ambiente...",
  description = "Preparando dados, sessoes e integracoes do workspace.",
  size = "lg",
  className,
}: InfinityLoaderProps) {
  return (
    <div className={cn("connecty-infinity-loader text-center sm:text-left", className)} role="status" aria-live="polite">
      <InfinityMark size={size} className="mx-auto sm:mx-0" />
      {eyebrow ? (
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-widest text-blue-600">
          {eyebrow}
        </p>
      ) : null}
      <p className="mt-2 text-xl font-semibold text-[var(--ch-text,#0f172a)]">
        {label}
      </p>
      {description ? (
        <p className="mt-2 text-sm leading-6 text-[var(--ch-muted,#64748b)]">
          {description}
        </p>
      ) : null}
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Full-page loading: light, with the ConnectyHub logo above the moving infinity. */
export function InfinityLoadingScreen({
  label,
  description,
}: Pick<InfinityLoaderProps, "label" | "description" | "eyebrow">) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-white to-slate-50 px-6 text-slate-900">
      <div className="flex w-full max-w-sm flex-col items-center text-center" role="status" aria-live="polite">
        <ConnectyLogo className="w-56 sm:w-64" alt="ConnectyHub" />
        <InfinityMark size="md" className="mt-8" />
        {label ? <p className="mt-5 text-base font-medium text-slate-800">{label}</p> : null}
        {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
      </div>
    </main>
  );
}

export function InfinityLoadingPanel({
  label = "Carregando dados...",
  description = "Preparando informacoes do painel.",
  eyebrow = "ConnectyHub OS",
  className,
}: InfinityLoaderProps) {
  return (
    <section
      className={cn("grid min-h-[360px] place-items-center rounded-xl border px-4 py-12", className)}
      style={{
        background: "var(--ch-panel, #ffffff)",
        borderColor: "var(--ch-border-strong, #e2e8f0)",
        color: "var(--ch-text, #0f172a)",
      }}
    >
      <InfinityLoader
        eyebrow={eyebrow}
        label={label}
        description={description}
        size="md"
        className="w-full max-w-sm"
      />
    </section>
  );
}
