import type { RepublishProgress } from './republish-plan';

/**
 * Reads the lines of a long answer in the browser. Gives up when the server goes silent, and after a total
 * limit, so a search never stays spinning forever.
 */
export async function readProgress<T>(url: string, body: unknown, report: (p: RepublishProgress) => void, options: { signal?: AbortSignal; silentMs?: number; totalMs?: number } = {}): Promise<T> {
  const { silentMs = 40000, totalMs = 280000 } = options, stop = new AbortController();
  const late = 'A busca demorou demais e foi interrompida. Nada foi enviado. Tente de novo ou escolha outra cópia.';
  let reason = '', silence: ReturnType<typeof setTimeout> | undefined;
  const end = (why: string) => { reason = why; stop.abort(); }, wake = () => { clearTimeout(silence); silence = setTimeout(() => end(late), silentMs); };
  const total = setTimeout(() => end(late), totalMs), leave = () => end('Busca cancelada.');
  options.signal?.addEventListener('abort', leave); if (options.signal?.aborted) leave();
  wake();
  try {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal });
    if (!response.ok || !response.body) { const data = await response.json().catch(() => null); throw Error(data?.error ?? 'O painel não respondeu. Tente de novo.'); }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read(); wake();
      rest += value ?? '';
      const lines = rest.split('\n'); rest = lines.pop() ?? '';
      for (const line of done && rest ? [...lines, rest] : lines) {
        if (!line.trim()) continue;
        const data = JSON.parse(line) as { progress?: RepublishProgress; result?: T; error?: string };
        if (data.error) throw Error(data.error);
        if (data.result !== undefined) return data.result;
        if (data.progress) report(data.progress);
      }
      if (done) throw Error('A conexão caiu antes do fim da busca. Nada foi enviado. Tente de novo.');
    }
  } catch (error) { throw reason ? Error(reason) : error; }
  finally { clearTimeout(silence); clearTimeout(total); options.signal?.removeEventListener('abort', leave); stop.abort(); }
}
