import { createClient } from "@/lib/supabase/client";

export type Device = { id: string; name: string };

export async function listDevices(): Promise<Device[]> {
  const { data } = await createClient().auth.mfa.listFactors();
  return (data?.totp ?? []).map(item => ({ id: item.id, name: item.friendly_name || "Aplicativo autenticador" }));
}

/** Returns the message to show, or null when the code was accepted. */
export async function confirmCode(factorId: string, code: string) {
  const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId, code });
  if (!error) return null;
  if (error.status === 429) return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  if (error.status === 422) return "Código incorreto. Confira o número atual no aplicativo e se a hora do celular está automática.";
  return "Não consegui confirmar agora. Tente de novo.";
}
