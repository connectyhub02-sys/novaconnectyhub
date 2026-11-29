import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Exclusão de dados e desconexão de contas | ConnectyHub",
  description: "Saiba como solicitar a exclusão de dados na ConnectyHub, desconectar integrações e revogar acessos. Consulte os canais de solicitação, prazos e condições.",
  alternates: { canonical: "/exclusao-de-dados" },
};

export default function DataDeletionPage() {
  return (
    <LegalPage
      title="Exclusao de Dados"
      description="Esta pagina informa como usuarios e empresas podem solicitar a exclusao de dados tratados pela ConnectyHub, inclusive dados associados a integracoes externas."
      updatedAt="3 de novembro de 2026"
      sections={[
        {
          title: "1. Como solicitar",
          paragraphs: [
            "Para YouTube e TikTok, acesse Redes sociais > Contas conectadas e escolha Desconectar. A confirmação exclui tokens, perfil e identificadores de publicação recebidos dessa rede e interrompe entregas pendentes. Isso não apaga os vídeos publicados no YouTube ou TikTok nem os arquivos originais da sua biblioteca; utilize a própria rede para remover os vídeos publicados.",
            "Envie uma solicitacao para connectyhub02@gmail.com usando o assunto Exclusao de Dados ConnectyHub.",
            "Informe o email da conta, nome da empresa, identificacao do workspace e quais dados deseja excluir ou desconectar.",
          ],
        },
        {
          title: "2. Integracoes Meta, Google e outras plataformas",
          paragraphs: [
            "Quando a solicitacao envolver dados recebidos de plataformas externas, a ConnectyHub removera tokens, credenciais e dados armazenados sob seu controle, respeitando obrigacoes legais, antifraude, fiscais e registros tecnicos necessarios.",
            "O usuario tambem pode revogar o acesso diretamente na plataforma externa, como Meta Business, Google Account ou Mercado Pago.",
          ],
        },
        {
          title: "3. Prazos e confirmacao",
          paragraphs: [
            "Apos recebermos a solicitacao, poderemos pedir informacoes adicionais para confirmar a titularidade ou autorizacao da empresa.",
            "Dados recebidos das APIs do YouTube são excluídos assim que possível e em até sete dias da solicitação. A desconexão pelo painel remove esses dados na própria operação.",
            "Quando a exclusao for concluida, enviaremos confirmacao pelo email informado na solicitacao.",
          ],
        },
        {
          title: "4. Dados que podem permanecer",
          paragraphs: [
            "Alguns registros podem ser mantidos quando forem necessarios para cumprimento de obrigacoes legais, auditoria, seguranca, prevencao a fraude, defesa de direitos ou continuidade operacional minima.",
          ],
        },
      ]}
    />
  );
}
