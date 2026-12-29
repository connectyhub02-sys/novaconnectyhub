import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverModuleHarness } from "./helpers/server-module-harness";
import type { createInitialCompany } from "../src/lib/account/initial-company";

function fixture(isComplete = true) {
  const rpc = vi.fn(async () => ({ data: { id: "new-company", name: "Nome escolhido" }, error: null }));
  const lib = serverModuleHarness<{ createInitialCompany: typeof createInitialCompany }>("src/lib/account/initial-company.ts", {
    "./signup-completion": { getAccountCompletionStatusForUser: async () => ({ accountType: "company", isComplete, companyName: "Loja Azul" }) },
  });
  const client = { rpc } as unknown as SupabaseClient;
  return { rpc, run: (name: string) => lib.createInitialCompany({ userId: "verified-user", client, name }) };
}
it("creates the first company only with the name the person chose", async () => {
  const f = fixture(); await f.run("  Oficina   Nova ");
  expect(f.rpc).toHaveBeenCalledWith("create_initial_client_company", { p_user_id: "verified-user", p_name: "Oficina Nova", p_automatic: false });
});
it("does not create for incomplete signup or missing/invalid names", async () => {
  const f = fixture(false);
  await expect(f.run("Loja")).rejects.toThrow("Complete"); expect(f.rpc).not.toHaveBeenCalled();
  for (const name of ["", "a", "a".repeat(121)]) await expect(fixture().run(name)).rejects.toThrow("nome");
});
