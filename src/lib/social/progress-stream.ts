import 'server-only';
import type { RepublishProgress } from './republish-plan';

/** One JSON per line: what is happening now, and the answer in the last line. A quiet line every 10 seconds proves the work is alive. */
export function progressResponse(work: (report: (p: RepublishProgress) => void) => Promise<unknown>) {
  const text = new TextEncoder();
  let open = true, timer: ReturnType<typeof setInterval> | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(out) {
      const line = (value: unknown) => { if (open) try { out.enqueue(text.encode(`${JSON.stringify(value)}\n`)); } catch { open = false; } };
      timer = setInterval(() => line({ alive: true }), 10000);
      void work(progress => line({ progress })).then(result => line({ result }), error => line({ error: error instanceof Error ? error.message : 'Operação indisponível.' }))
        .finally(() => { clearInterval(timer); if (open) { open = false; out.close(); } });
    },
    cancel() { open = false; clearInterval(timer); },
  });
  return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' } });
}
