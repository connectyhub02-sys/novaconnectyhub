import { expect, it } from "vitest";
import { GET } from "../src/app/solucoes/producao-de-videos/conversar/route";

it("encaminha os links antigos para os planos sem abrir um pedido de produção pelo WhatsApp", async () => {
  const response = await GET(new Request("https://www.connectyhub.com.br/solucoes/producao-de-videos/conversar?estilo=clone"));
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe("https://www.connectyhub.com.br/#planos");
  expect(response.headers.get("cache-control")).toBe("no-store");
});
