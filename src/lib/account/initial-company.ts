import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAccountCompletionStatusForUser } from "./signup-completion";

export type InitialCompany = {
  id: string; name: string; slug: string | null; plan_code: string; status: string; created_at: string | null;
};

/** Signing up only opens the account. The company exists when the person names it in the guided setup. */
export async function createInitialCompany(input: {
  userId: string; client: SupabaseClient; name: string;
}): Promise<InitialCompany | null> {
  const completion = await getAccountCompletionStatusForUser({ userId: input.userId, client: input.client });
  if (!completion.isComplete) throw new Error("Complete seu cadastro antes de criar a empresa.");
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 120) throw new Error("Informe um nome de empresa entre 2 e 120 caracteres.");
  const { data, error } = await input.client.rpc("create_initial_client_company", {
    p_user_id: input.userId, p_name: name, p_automatic: false,
  });
  if (error) throw new Error("Não foi possível criar a primeira empresa. " + error.message);
  return data as InitialCompany | null;
}
