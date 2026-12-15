import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { agendaNameFor } from "@/lib/orkesio/phone-agenda";

describe("nome para a agenda do celular", () => {
  it("aceita nome de gente e recusa número ou emoji", () => {
    expect(agendaNameFor("  Maria   Souza ")).toBe("Maria Souza");
    expect(agendaNameFor("+55 11 99999-9999")).toBeNull();
    expect(agendaNameFor("🌸")).toBeNull();
    expect(agendaNameFor("A")).toBeNull();
    expect(agendaNameFor(null)).toBeNull();
  });
});
