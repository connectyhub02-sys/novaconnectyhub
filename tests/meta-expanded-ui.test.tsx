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

it("prioriza a rede autorizada e mostra a correção quando falta um ativo", () => {
  const html = renderToStaticMarkup(<MetaProfileInsights companyId="demo" access={{facebook:"available", instagram:"authorization_missing"}}><p>Perfil Instagram</p></MetaProfileInsights>);
  expect(html).toContain("Leitura autorizada");
  expect(html).not.toContain("Perfil Instagram");
  expect(html).not.toContain("<details");
  const blocked = renderToStaticMarkup(<MetaProfileInsights companyId="demo" access={{instagram:"asset_missing",facebook:"authorization_missing"}} connectionHref="/admin/meta/social" />);
  expect(blocked).toContain("Selecione o perfil profissional");
  expect(blocked).toContain("/admin/meta/social");
  expect(blocked).not.toContain("Consultar métricas");
});
