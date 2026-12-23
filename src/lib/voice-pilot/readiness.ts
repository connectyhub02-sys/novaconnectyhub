// A booking or a campaign response only grants permission to ask later.
export const readinessWindow = 5 * 60_000;
export const readinessQuestion =
  "Estou à disposição. Posso te ligar agora? Responda “pode ligar” ou me diga outro horário.";
export function explicitVoiceReply(text: string) {
  const reply = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[.!]+$/, "")
    .replace(/\s+/g, " ");
  return /^(?:(?:sim|beleza|ok),? )?(?:pode (?:me )?ligar(?: agora)?|liga agora|me liga agora|pode sim|sim)$/.test(
    reply,
  );
}
export function ready(
  job: { due: number; expires: number; asked?: number; confirmed?: number },
  now: number,
) {
  return (
    job.asked !== undefined &&
    job.confirmed !== undefined &&
    job.due <= job.asked &&
    job.asked <= job.confirmed &&
    job.confirmed <= now &&
    now < Math.min(job.expires, job.asked + readinessWindow)
  );
}
