import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ModelActions } from "@/components/connectyhub-os/meta-model-actions";
import { MetaAdBuilder } from "@/components/connectyhub-os/meta-ad-builder";
import { MetaProfileInsights } from "@/components/connectyhub-os/meta-profile-insights";

it("expõe a gestão de um modelo existente no Chat Meta sem alterar nada ao renderizar", () => {
  const html = renderToStaticMarkup(<ModelActions
    model={{ id: "123456", name: "atendimento", category: "UTILITY", status: "APPROVED",
      language: "pt_BR", components: [{ type: "BODY", text: "Olá" }] }}
    busy={false}
    save={async () => { throw Error("Edição sem interação"); }}
  />);
  expect(html).toContain("Editar modelo");
  expect(html).toContain("Excluir");
});

it("oferece ao cliente as ações de análise e de criação manual", () => {
  expect(renderToStaticMarkup(<MetaAdBuilder companyId="demo" />)).toContain("Criar campanha manual");
  expect(renderToStaticMarkup(<MetaProfileInsights companyId="demo" />)).toContain("Desempenho no Instagram e Facebook");
});
