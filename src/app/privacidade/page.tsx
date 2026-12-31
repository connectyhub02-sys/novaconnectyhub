import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Política de Privacidade | ConnectyHub",
  description: "Como a ConnectyHub usa e protege dados pessoais, tokens e informações do Google/YouTube, com controles de acesso, revogação e exclusão.",
  alternates: { canonical: "/privacidade" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de Privacidade"
      description="Esta política explica como a ConnectyHub coleta, usa, protege e permite a exclusão de dados em seus painéis, automações, integrações e agentes de atendimento."
      updatedAt="31 de dezembro de 2026"
      sections={[
        {
          title: "Estatísticas das páginas públicas",
          paragraphs: [
            "Com sua autorização no controle de Cookies, usamos Google Analytics 4 para medir visitas, sessões, páginas acessadas e origens do tráfego do site público da ConnectyHub. O Google recebe informações técnicas do navegador e da visita e utiliza cookies para distinguir visitas. Você pode recusar ou retirar sua autorização pelo botão Cookies no site.",
            "Essa medição não inclui painéis internos nem lojas de empresas clientes. A tag não envia nomes, emails, telefones, conteúdo de formulários, parâmetros ou fragmentos da URL. Os recursos de personalização de anúncios e Google Signals permanecem desativados. Os relatórios agregados são acessíveis apenas aos administradores da ConnectyHub.",
            "Separadamente, se a ConnectyHub habilitar a medição de cadastros, pessoas que acabaram de concluir sua conta podem optar por enviar ao Google Ads a confirmação desse cadastro. Esse envio é opcional, não mede a navegação do painel e inclui um identificador do evento para evitar contagem repetida, sem campos de nome, email, telefone ou conteúdo da conta. O Google também recebe informações técnicas da conexão e do navegador e pode utilizar cookies para atribuição. A medição é apresentada somente após a conclusão recente do cadastro; recusar não altera o acesso. A opção da plataforma permanece desligada até ativação explícita do administrador.",
          ],
          links: [{ label: "Como o Google usa informações de sites parceiros", href: "https://policies.google.com/technologies/partner-sites" }],
        },
        {
          title: "1. Dados que coletamos",
          paragraphs: [
            "Coletamos dados fornecidos por usuarios e empresas durante cadastro, contratacao, configuracao de agentes, integracoes e uso dos paineis da plataforma.",
            "Quando uma empresa conecta plataformas externas, como Meta, Google ou Mercado Pago, podemos receber dados autorizados pelo proprio usuario durante o fluxo oficial de permissao.",
          ],
          items: [
            "Dados de conta: nome, email, empresa, usuario responsavel e configuracoes do workspace.",
            "Dados operacionais: conversas, leads, campanhas, produtos, pedidos, eventos, historico de atendimento e logs tecnicos.",
            "Dados de integracao Meta: contas de anuncios, paginas, contas Instagram Business, pixels, metricas, campanhas, insights e tokens autorizados pelo usuario.",
            "Dados de pagamento e catalogo: status de pedidos, referencias de pagamento, produtos e dados necessarios para operar checkout e cobrancas.",
          ],
        },
        {
          title: "2. Como usamos os dados",
          paragraphs: [
            "Usamos os dados para operar a plataforma, entregar automacoes, exibir dashboards, responder conversas, processar eventos, manter seguranca e melhorar a experiencia dos usuarios.",
            "Os dados de plataformas externas sao usados somente para os recursos solicitados pelo cliente, como acompanhamento de campanhas, leitura de metricas, conexao de contas e atendimento multicanal quando habilitado.",
          ],
        },
        {
          title: "3. Compartilhamento",
          paragraphs: [
            "A ConnectyHub nao vende dados pessoais. Podemos compartilhar dados somente com provedores necessarios para hospedagem, banco de dados, mensageria, pagamentos, analise tecnica, seguranca e execucao das funcionalidades contratadas.",
            "Quando o usuario conecta uma plataforma externa, o tratamento tambem segue as politicas e permissoes dessa plataforma.",
          ],
        },
        {
          title: "4. Segurança e proteção de dados sensíveis",
          paragraphs: [
            "Protegemos dados pessoais e informações recebidas das APIs do Google/YouTube com controles técnicos de transmissão, armazenamento e acesso. As páginas da plataforma e as comunicações com as APIs oficiais do Google usam HTTPS/TLS para proteger os dados em trânsito.",
            "Os tokens de acesso e de renovação do Google/YouTube e do TikTok são criptografados antes de serem gravados no banco de dados, com AES-256-GCM. A chave de criptografia fica na configuração privada do servidor, separada dos registros criptografados. A aplicação usa esses tokens no servidor para as operações autorizadas; o painel não entrega os tokens ao navegador nem os mostra ao usuário.",
            "No painel, o acesso às conexões, aos dados de canal, à gestão da biblioteca e às publicações exige uma sessão autenticada e a verificação das permissões na empresa correspondente. A conexão e a alteração de contas sociais ficam restritas aos gestores autorizados. Cada operação confere a empresa e o usuário responsável para impedir que uma empresa consulte ou altere os dados de outra. Os endereços de arquivos usados na transferência para as redes seguem o tratamento explicado na seção 7.",
            "A autorização OAuth é vinculada ao usuário, à empresa e ao navegador por um estado temporário, de uso único, e por um cookie de segurança HttpOnly, Secure e SameSite. Validamos a origem das solicitações de alteração e aplicamos limites de requisições ao fluxo de conexão para reduzir tentativas de uso indevido. Não solicitamos nem armazenamos a senha da Conta do Google.",
            "Na integração com o YouTube, os dados do canal são usados para identificar o canal autorizado e executar as funcionalidades de publicação escolhidas pelo usuário. Tokens e credenciais não são enviados aos provedores de IA. O usuário pode interromper o acesso, revogar a autorização e solicitar a exclusão dos dados conforme a seção 7. Nenhuma medida elimina todos os riscos; suspeitas de acesso indevido podem ser comunicadas pelo contato desta política.",
          ],
        },
        {
          title: "5. Direitos do usuario",
          paragraphs: [
            "O usuario pode solicitar acesso, correcao, desconexao de integracoes, exportacao ou exclusao de dados, conforme aplicavel pela legislacao brasileira de protecao de dados.",
            "Solicitacoes podem ser enviadas para connectyhub02@gmail.com. Para exclusao de dados de integracoes, tambem e possivel desconectar a conta no painel quando o recurso estiver disponivel.",
          ],
        },
        {
          title: "6. Redes sociais e publicação de vídeos",
          paragraphs: [
            "A ConnectyHub utiliza os Serviços de API do YouTube e as APIs oficiais do TikTok. A conexão é opcional e ocorre na tela de autorização de cada plataforma. Não solicitamos a senha do Google, do YouTube ou do TikTok e não exigimos que o usuário forneça chaves de desenvolvedor.",
            "No YouTube, acessamos a identificação e o nome do canal autorizado, as permissões concedidas e informações necessárias para enviar o vídeo aprovado e acompanhar seu processamento. No TikTok, acessamos a identificação, o nome e informações do perfil autorizado, as opções e os limites atuais de publicação e o resultado dos envios. Os tokens de acesso e renovação são armazenados criptografados no servidor e vinculados à empresa que realizou a conexão.",
            "Se você ativar os comentários, acessamos os comentários públicos dos seus vídeos no YouTube, com o nome público de quem comentou, para mostrar no painel e publicar as suas respostas. O texto do comentário pode ser enviado ao provedor de IA para sugerir a resposta. Por padrão, você aprova cada resposta; o modo automático só funciona se você o ativar. Também lemos as estatísticas do seu canal para mostrar o seu desempenho.",
            "Threads, X e LinkedIn são integrações opcionais cuja disponibilidade depende da aprovação dos aplicativos, da configuração e das permissões concedidas por cada titular. Quando habilitadas, usamos identificação do perfil ou Página autorizada, publicações e métricas disponibilizadas pela rede para mostrar conteúdo, enviar vídeos expressamente aprovados e apresentar seus resultados. No LinkedIn, esta integração atende Páginas administradas. Tokens dessas redes também são criptografados com AES-256-GCM e vinculados à empresa autorizada. Não solicitamos senhas dessas contas.",
            "A biblioteca guarda os vídeos enviados pelo próprio usuário e seus dados técnicos. Os rascunhos registram título, legenda, destinos, privacidade, declarações, aprovação e agendamento. A ConnectyHub envia à rede escolhida o arquivo e as configurações aprovadas pelo usuário; cada rede processa e modera o conteúdo de forma independente. A autorização de uma conta, por si só, não inicia uma publicação.",
            "Quando o usuário solicita uma análise de vídeo com IA, o arquivo que ele enviou e o contexto necessário são processados pelos provedores de IA usados pela ConnectyHub, conforme o recurso e o consumo apresentados no painel. A avaliação editorial não é uma métrica fornecida pelo YouTube ou TikTok. Os tokens de acesso das redes sociais não são enviados ao modelo de IA.",
            "O uso e a transferência de informações recebidas das APIs do Google seguem a Política de Dados do Usuário dos Serviços de API do Google, inclusive os requisitos de Uso Limitado. Não vendemos esses dados, não os utilizamos para publicidade personalizada e não os utilizamos para treinar modelos de IA de uso geral.",
          ],
          links: [
            { label: "Política de Privacidade do Google", href: "https://policies.google.com/privacy" },
            { label: "Política de Dados do Usuário dos Serviços de API do Google", href: "https://developers.google.com/terms/api-services-user-data-policy" },
            { label: "Política de Privacidade do TikTok", href: "https://www.tiktok.com/legal/page/row/privacy-policy/pt-BR" },
          ],
        },
        {
          title: "7. Desconexão e exclusão de dados das redes sociais",
          paragraphs: [
            "Em Redes sociais > Contas conectadas, o usuário pode desconectar uma conta e excluir os dados recebidos dessa integração. A ação remove tokens, perfil, vínculos de conta, identificadores e endereços de resultados de publicação na ConnectyHub, interrompe entregas pendentes e solicita a revogação à plataforma. Um envio já recebido pela rede pode concluir e deve ser conferido no próprio perfil. O painel informa quando a revogação externa não puder ser confirmada. Também é possível revogar o acesso diretamente nas configurações da conta Google ou TikTok.",
            "As autorizações ativas são verificadas periodicamente, com revalidação diária. Conexões sem confirmação bem-sucedida por seis dias são removidas com os dados associados. Os dados recebidos das APIs nos registros de entrega são removidos em até 30 dias; por isso, links e identificadores antigos podem deixar de aparecer. O histórico preserva o destino, o resultado e as datas da operação, sem os dados de identificação recebidos da rede.",
            "Você também pode solicitar a exclusão por connectyhub02@gmail.com, identificando a empresa e a conta. Os dados recebidos das APIs do YouTube relacionados à solicitação são excluídos assim que possível, em até sete dias. Os vídeos originais enviados por você à biblioteca, seus títulos, legendas e registros comerciais têm finalidade própria; a solicitação pode incluir sua exclusão, observadas as obrigações legais aplicáveis.",
            "Desconectar ou excluir dados na ConnectyHub não apaga os vídeos já publicados no YouTube ou TikTok. Para remover uma publicação dessas redes, utilize os controles da própria plataforma.",
            "Os controles de desconexão e exclusão local também se aplicam a Threads, X e LinkedIn: removemos tokens, vínculos, dados de perfil, caches de métricas e referências recebidas dessas APIs. Quando a revogação externa automática não estiver disponível, remova o aplicativo também nas configurações da respectiva rede. Uma publicação já enviada continua na rede até que o titular a exclua por seus próprios controles.",
            "Utilizamos cookies de sessão e de segurança para autenticação e proteção do fluxo de conexão. Arquivos destinados à publicação são disponibilizados ao provedor pelo endereço necessário para a transferência; não envie conteúdo sem autorização para esse processamento.",
          ],
          links: [
            { label: "Revogar acesso na Conta do Google", href: "https://security.google.com/settings/security/permissions" },
            { label: "Gerenciar conexões na ConnectyHub", href: "/dashboard/redes-sociais/contas" },
          ],
        },
        {
          title: "Google Agenda e Google Meet",
          paragraphs: [
            "Quando o proprietário ou administrador da empresa conecta um atendimento individual ao Google Agenda, identificamos a conta pelo e-mail verificado. A permissão permite consultar, criar, alterar e excluir eventos nos calendários pertencentes à conta. A ConnectyHub usa o calendário principal para verificar horários livres e sincronizar as reservas desse atendimento.",
            "Para evitar conflitos, consultamos o identificador, o início, o fim, o estado e a indicação de disponibilidade dos eventos no período pesquisado. Essa consulta de disponibilidade dispensa títulos, descrições e listas de participantes. Ao criar uma reserva, enviamos ao Google o serviço, o horário e uma referência da reserva para criar um evento privado. Em caso de remarcação ou cancelamento pela ConnectyHub, atualizamos ou excluímos o evento correspondente.",
            "Se a empresa ativar o Google Meet, solicitamos uma sala para cada nova reserva. Os avisos habilitados podem compartilhar o link e os dados do compromisso com o cliente e os responsáveis cadastrados, por meio do provedor de WhatsApp. Se a empresa ativar convites por e-mail, enviamos ao Google o endereço do convidado quando disponível e autorizado.",
            "Mantemos o e-mail da conta, as preferências da conexão e o token de renovação criptografado enquanto o vínculo estiver ativo. A referência do evento, o estado da sincronização e, quando aplicável, o e-mail do convidado e o link do Meet podem integrar o registro da reserva. Os avisos enviados podem integrar o histórico de atendimento. Esses registros permanecem enquanto a empresa mantiver esse histórico ou até a exclusão solicitada, observadas as obrigações legais aplicáveis.",
            "Para interromper a sincronização, abra Agenda, selecione Atendimentos e horários, entre em Google e avisos e escolha Desconectar no atendimento. Isso remove o vínculo e a credencial armazenada na ConnectyHub. Eventos já criados no Google e mensagens já entregues permanecem nos respectivos serviços. Você também pode revogar a autorização na Conta do Google. Para solicitar a exclusão de dados da reserva e do histórico na ConnectyHub, escreva para connectyhub02@gmail.com e identifique a empresa e a conta.",
          ],
          links: [{ label: "Gerenciar conexões da Conta do Google", href: "https://myaccount.google.com/connections" }],
        },
        {
          title: "Central Google e serviços opcionais",
          paragraphs: [
            "Os gestores escolhem separadamente quais serviços Google conectar. A conexão não ativa anúncios, não publica tags e não inicia campanhas pagas. As permissões adicionais são solicitadas quando o gestor escolhe o serviço; as funcionalidades dependem das aprovações do Google e da conta correspondente.",
            "No Merchant Center, consultamos as contas acessíveis, informações do site, fontes de produtos, frete, devoluções e diagnósticos. Quando o gestor ativa a sincronização, enviamos os dados públicos dos produtos elegíveis da própria loja, incluindo título, descrição, imagem, endereço, preço e estoque. Mantemos identificadores e recibos para atualizar esses produtos e remover somente os itens enviados por essa integração que deixarem de estar elegíveis.",
            "Quando disponível e escolhido pelo gestor, o cadastro de loja Merchant cria uma subconta exclusiva na estrutura multicliente da ConnectyHub. Enviamos ao Google o nome comercial, o endereço público da loja e o e-mail confirmado do gestor para o convite de administrador. Registramos o consentimento e o vínculo da organização. A preparação da subconta não inicia sincronização. Desativar o serviço interrompe as operações da integração, mas preserva a subconta, acessos e produtos no Google; migração ou encerramento desse vínculo deve ser solicitado à equipe.",
            "No AdSense, a autorização de leitura permite consultar contas, sites, estado de aprovação, código oficial de anúncios e relatórios agregados do domínio escolhido, incluindo receita estimada, visualizações e cliques. Consultar esses dados não instala anúncios nas páginas. A monetização de páginas hospedadas em domínio compartilhado depende de habilitação específica e não é ativada pela conexão da conta.",
            "Após habilitação do AdSense for Platforms pelo Google, o gestor poderá escolher preparar a verificação da própria página. Essa preparação publica apenas metadados com os identificadores AdSense e a URL da loja, sem carregar código de anúncios. É possível retirar esses metadados no painel; desativar o serviço também os remove. A preparação não se aplica ao site institucional da ConnectyHub. A proposta da plataforma destina ao cliente 100% da receita AdSense do editor, após a participação padrão do Google, sujeita às condições confirmadas com o Google.",
            "No Tag Manager, consultamos contas e contêineres, preparamos tags Google em um contêiner dedicado e criamos uma versão para revisão. A publicação requer uma ação do gestor; a instalação das tags na loja é uma escolha separada. No domínio compartilhado, somente os identificadores Google aceitos pela plataforma são instalados, com consentimento do visitante, sem executar código livre do contêiner.",
            "As configurações, identificadores de contas e recibos são vinculados à empresa. Relatórios são consultados para apresentação ao gestor, e os tokens permanecem criptografados no servidor. Desativar um serviço interrompe sua automação local e as tags instaladas por esse fluxo, mas preserva produtos e versões já existentes no Google e não remove códigos instalados em sites externos. O titular pode revogar o acesso na Conta do Google e solicitar a exclusão dos registros pelo contato desta política.",
          ],
          links: [{ label: "Gerenciar acesso na Conta do Google", href: "https://myaccount.google.com/connections" }],
        },
        {
          title: "Painel do Google Ads",
          paragraphs: [
            "Quando o gestor autoriza o Google Ads e escolhe a conta de anúncios da empresa, consultamos a conta, as campanhas, os grupos, os anúncios, as palavras-chave, os termos pesquisados, os públicos, as conversões, as estratégias de lance, as recomendações, o histórico de mudanças e os resultados agregados, para mostrar tudo no painel dessa empresa. Os dados de uma conta não são mostrados a outras empresas nem usados para publicidade da ConnectyHub.",
            "Criamos ou alteramos campanhas, verbas, lances, anúncios e recursos quando o gestor confirma a ação no painel. Regras automáticas só agem depois que o gestor as liga, e podem ser desligadas a qualquer momento. Registramos quem fez cada mudança. O valor dos anúncios é cobrado diretamente pelo Google.",
            "Se o gestor ligar a importação de leads, recebemos as respostas que a pessoa enviou no formulário do anúncio, como nome, telefone, e-mail e cidade, e as guardamos no CRM da empresa responsável pelo anúncio.",
            "Se o gestor ligar o envio de vendas, e somente para visitantes que aceitaram a medição, informamos ao Google o identificador do clique no anúncio, o código do pedido, o valor e a data da compra. Não enviamos nome, telefone, e-mail ou endereço do comprador nesse recurso.",
            "Se o gestor enviar uma lista de clientes, os telefones e e-mails da planilha são transformados em códigos irreversíveis (SHA-256) no próprio navegador. Somente esses códigos passam pelo nosso servidor e seguem para o Google, pela API Data Manager, para a conta de anúncios escolhida. Não guardamos a planilha nem os códigos, e não os usamos para outra finalidade nem os repassamos a terceiros. O gestor declara antes que pode usar esses contatos em anúncios. A autorização para vendas e listas é pedida à parte e serve apenas para esses dois envios.",
            "Quando o gestor pede uma análise ou um plano de campanha com inteligência artificial, enviamos ao Google Gemini os resultados das campanhas, as palavras-chave, os termos pesquisados e as informações da empresa e dos produtos necessários para a resposta. Isso só acontece a pedido, com o consumo de créditos informado antes. As respostas dos formulários não entram nesse envio.",
            "O uso das informações recebidas das APIs do Google segue a Política de Dados do Usuário dos Serviços de API do Google, incluindo os requisitos de uso limitado. O gestor pode desconectar a conta na Central Google ou revogar o acesso na Conta do Google, e pedir a exclusão dos registros pelo contato desta política. As campanhas já criadas continuam no Google Ads.",
          ],
          links: [{ label: "Gerenciar acesso na Conta do Google", href: "https://myaccount.google.com/connections" }, { label: "Política de Dados do Usuário dos Serviços de API do Google", href: "https://developers.google.com/terms/api-services-user-data-policy" }],
        },
        {
          title: "8. Contato",
          paragraphs: [
            "Para duvidas sobre privacidade, seguranca, uso de dados ou solicitacoes relacionadas a LGPD, entre em contato pelo email connectyhub02@gmail.com.",
          ],
        },
      ]}
    />
  );
}
