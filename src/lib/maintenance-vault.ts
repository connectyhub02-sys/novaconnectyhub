import { resolveMaintenanceFieldSource, type FieldSource } from "@/lib/maintenance-layout";
import type { StatusTone, Tone } from "@/lib/connectyhub-os-data";
import { getUazapiConfig } from "@/lib/uazapi/config";
import { uazapiOperations } from "@/lib/uazapi/operations";

export type CredentialKind = "secret" | "public" | "endpoint" | "identifier";
export type CredentialRequirement = "required" | "recommended" | "optional";

export type CredentialDefinition = {
  label: string;
  env: string;
  aliases?: string[];
  kind: CredentialKind;
  requirement: CredentialRequirement;
  section?: string;
  multiline?: boolean;
  help: string;
};

export type IntegrationDefinition = {
  id: string;
  name: string;
  sector: string;
  owner: string;
  description: string;
  tone: Tone;
  modules: string[];
  fields: CredentialDefinition[];
};

export type CredentialSnapshot = CredentialDefinition & {
  configured: boolean;
  displayValue: string;
  resolvedEnv: string;
  source: FieldSource;
  directSource?: FieldSource;
  /** Valor presente nas variáveis de ambiente do servidor, mesmo quando o cofre prevalece. */
  environmentConfigured: boolean;
};

export type IntegrationSnapshot = Omit<IntegrationDefinition, "fields"> & {
  status: StatusTone;
  readiness: number;
  configuredFields: number;
  missingRequired: number;
  fields: CredentialSnapshot[];
};

export type MaintenanceDiagnostic = {
  label: string;
  value: string;
  detail: string;
  status: StatusTone;
};

export type MaintenanceVaultSnapshot = {
  generatedAt: string;
  environment: string;
  summary: {
    integrations: number;
    readyIntegrations: number;
    warningIntegrations: number;
    criticalIntegrations: number;
    fields: number;
    configuredFields: number;
    missingRequired: number;
    uazapiOperations: number;
  };
  integrations: IntegrationSnapshot[];
  diagnostics: MaintenanceDiagnostic[];
};

export type MaintenanceStoredCredential = {
  integration_id: string;
  env_name: string;
  value_preview: string;
};

type StoredCredentialMap = Map<string, MaintenanceStoredCredential>;

export const maintenanceIntegrations: IntegrationDefinition[] = [
  {
    id: 'twilio_lookup', name: 'Twilio Lookup · Telefone e identidade', sector: 'Consultas e Pesquisa', owner: 'Administrador da plataforma',
    description: 'Operadora/tipo de linha e comparação de dados informados pelo titular. Custos separados por serviço. Não revela endereço pelo telefone. Salvar a chave não habilita consumo pago.',
    tone: 'cyan', modules: ['Consultas e Pesquisa'], fields: [
      {label:'API Key SID do Lookup',env:'INTELLIGENCE_TWILIO_API_KEY',kind:'secret',requirement:'required',help:'Chave dedicada da conta Twilio com acesso a Lookup. Não altera WhatsApp ou outros módulos.'},
      {label:'API Key Secret do Lookup',env:'INTELLIGENCE_TWILIO_API_SECRET',kind:'secret',requirement:'required',help:'Segredo da API Key. Contratação, cobertura Brasil e homologação de cada serviço são necessárias.'},
    ],
  },
  {
    id: 'zerobounce', name: 'ZeroBounce · Verificação de e-mail', sector: 'Consultas e Pesquisa', owner: 'Administrador da plataforma',
    description: 'Verifica entregabilidade, MX e endereço descartável. Exige saldo contratado. Recursos adicionais pagos são desabilitados no conector. Salvar a chave não habilita consumo.',
    tone: 'cyan', modules: ['Consultas e Pesquisa'], fields: [
      {label:'Chave da API ZeroBounce',env:'ZEROBOUNCE_API_KEY',kind:'secret',requirement:'required',help:'Chave da conta da plataforma. Confirmar uso integrado, custo por crédito e homologação antes de liberar.'},
    ],
  },
  {
    id: 'apibrasil', name: 'APIBrasil · Catálogo e consultas', sector: 'Consultas e Pesquisa', owner: 'Administrador da plataforma',
    description: 'Uma credencial no servidor para os serviços APIBrasil. Catálogo, margens e conexão MCP em Admin → Planos → Consultas → Catálogo APIBrasil. Recarga e cartão são gerenciados diretamente no fornecedor.',
    tone: 'cyan', modules: ['Consultas e Pesquisa'], fields: [
      {label:'Bearer Token APIBrasil',env:'APIBRASIL_BEARER_TOKEN',kind:'secret',requirement:'required',help:'Token de integração da conta APIBrasil, sem o prefixo Bearer. Não informe senha nem dados do cartão. Salvar não executa consultas.'},
    ],
  },
  {
    id: 'serpro_cpf', name: 'Serpro · Consulta CPF v3', sector: 'Consultas e Pesquisa', owner: 'Administrador da plataforma',
    description: 'Situação cadastral com CPF e nascimento informados; comparação do nome fornecido. Não retorna renda ou patrimônio. Exige contrato Consulta CPF v3 e homologação; salvar credenciais não habilita consumo.',
    tone: 'cyan', modules: ['Consultas e Pesquisa'], fields: [
      {label:'Consumer Key — Consulta CPF',env:'SERPRO_CPF_CONSUMER_KEY',kind:'secret',requirement:'required',help:'Chave do contrato Consulta CPF v3 da plataforma, obtida na Área do Cliente Serpro.'},
      {label:'Consumer Secret — Consulta CPF',env:'SERPRO_CPF_CONSUMER_SECRET',kind:'secret',requirement:'required',help:'Segredo OAuth2. Tokens temporários são obtidos no servidor; não cole tokens de sessão.'},
    ],
  },
  {
    id: "bigdatacorp", name: "BigDataCorp · Consultas", sector: "Consultas e Pesquisa", owner: "Administrador da plataforma",
    description: "Cadastro de pessoas. Salvar credenciais não habilita consultas pagas. Contrato e homologação por dataset continuam necessários.",
    tone: "cyan", modules: ["Consultas e Pesquisa"], fields: [
      { label: "Access Token", env: "BIGDATACORP_ACCESS_TOKEN", kind: "secret", requirement: "required", help: "Token da conta contratada. Uso exclusivo no servidor; cofre prevalece sobre ambiente." },
      { label: "Token ID", env: "BIGDATACORP_TOKEN_ID", kind: "secret", requirement: "required", help: "Identificador associado ao Access Token. Não é uma chave da API ConnectyHub." },
    ],
  },
  {
    id: "serpapi", name: "SerpApi · Pesquisa web", sector: "Consultas e Pesquisa", owner: "Administrador da plataforma",
    description: "Pesquisa web estruturada. Credencial configurada não significa conexão homologada nem autoriza consumo pago.",
    tone: "cyan", modules: ["Consultas e Pesquisa"], fields: [
      { label: "Chave SerpApi", env: "SERPAPI_API_KEY", kind: "secret", requirement: "required", help: "Chave da conta do fornecedor; franquia e custos controlados em Administração de Consultas." },
    ],
  },
  {
    id: "brasilapi", name: "BrasilAPI · CNPJ", sector: "Consultas e Pesquisa", owner: "Administrador da plataforma",
    description: "API externa gratuita, sem chave. Consultas pontuais de empresa; sem varredura ou processamento em lotes. Teste uma consulta real na seção abaixo.",
    tone: "cyan", modules: ["Consultas e Pesquisa"], fields: [],
  },
  {
    id: "viacep", name: "ViaCEP · Endereços", sector: "Consultas e Pesquisa", owner: "Administrador da plataforma",
    description: "API externa gratuita, sem chave. Retorna endereço por CEP; não comprova residência. Consulta pontual, sem lotes. Teste uma consulta real na seção abaixo.",
    tone: "cyan", modules: ["Consultas e Pesquisa"], fields: [],
  },

  {
    id: "google-analytics", name: "Google Analytics · site ConnectyHub", sector: "Divulgação", owner: "Administrador da plataforma",
    description: "Leitura dos relatórios GA4 do site público, independente de Google Ads e YouTube. O acesso real é validado no painel Analytics do site.",
    tone: "cyan", modules: ["Analytics do site"], fields: [
      { label: "Conta de serviço GA4 (JSON)", env: "GOOGLE_ANALYTICS_SERVICE_ACCOUNT_JSON", kind: "secret", requirement: "required", multiline: true,
        help: "Conta de serviço com papel Leitor somente na propriedade GA4 da ConnectyHub. Analytics Data API habilitada; não conceder papéis de projeto no Cloud." },
    ],
  },
  {
    id: "infrastructure",
    name: "Infraestrutura / Admin OS",
    sector: "Operação interna",
    owner: "Administrador da plataforma",
    description: "Cofre do cockpit por projeto. Ambiente explícito prevalece. Não habilita SQL ou jobs automaticamente; clientes não recebem acesso.",
    tone: "cyan",
    modules: ["Infraestrutura", "Supabase", "Migrations"],
    fields: [
      { label: "Administradores de infraestrutura", env: "INFRA_ADMIN_USER_IDS", kind: "secret", requirement: "required", help: "UUIDs separados por vírgula de usuários que já são administradores da plataforma. Autoriza preparar SQL; execução ainda exige conexão e confirmação." },
      { label: "Coletores por projeto (JSON)", env: "INFRA_HEALTH_PROJECTS_JSON", kind: "secret", requirement: "required", multiline: true, help: "Objeto por ID de projeto: supabaseUrl, supabaseKey própria, supabaseProbeTable (consulta sem linhas), app, inngest e inngestAuthorization. Valores ficam criptografados. Não incluir DSNs antigos nem chaves de outro projeto." },
    ],
  },
  {
    id: "uazapi",
    name: "Uazapi / WhatsApp Gateway",
    sector: "Conexao da plataforma",
    owner: "Setor de Atendimento IA",
    description:
      "Credenciais-mae da conta UazapiGO: Server URL e Admin Token. Instancias, QR Code, token da instancia e webhooks sao gerados quando cada WhatsApp e conectado.",
    tone: "green",
    modules: ["Server URL", "Admin Token", "Criacao de instancias", "Conexao por QR"],
    fields: [
      {
        label: "Server URL",
        env: "UAZAPI_BASE_URL",
        aliases: ["UAZAPI_ACCOUNT_EMAIL"],
        kind: "endpoint",
        requirement: "required",
        help: "URL do servidor exibida no painel UazapiGO, por exemplo https://connectyhub.uazapi.com.",
      },
      {
        label: "Admin token",
        env: "UAZAPI_ADMIN_TOKEN",
        kind: "secret",
        requirement: "required",
        help: "Token administrativo para a ConnectyHub criar e controlar instancias WhatsApp automaticamente.",
      },
    ],
  },
  {
    id: "gemini",
    name: "Gemini / Google AI Core",
    sector: "LLM de atendimento e agentes",
    owner: "Setor de Inteligencia Artificial",
    description:
      "LLM global usado pelos agentes de atendimento, analise de leads, CEO Digital e revenda de tokens com margem.",
    tone: "cyan",
    modules: ["Google Gemini", "Modelo global", "Teste de conexao", "CEO Digital"],
    fields: [
      {
        label: "Google Gemini API Key",
        env: "GEMINI_API_KEY",
        aliases: ["GOOGLE_GENERATIVE_AI_API_KEY", "GOOGLE_AI_API_KEY"],
        kind: "secret",
        requirement: "required",
        help: "Chave da conta Google AI usada pela ConnectyHub para comprar tokens e revender creditos aos clientes.",
      },
      {
        label: "Modelo Gemini global",
        env: "GEMINI_DEFAULT_MODEL",
        kind: "identifier",
        requirement: "recommended",
        help: "Modelo padrao usado pelos agentes. Recomendado: gemini-3.6-flash.",
      },
      {
        label: "Modelo Gemini de voz",
        env: "GEMINI_TTS_MODEL",
        kind: "identifier",
        requirement: "recommended",
        help: "Modelo padrao para a voz de baixo custo do painel de agentes. Use um modelo TTS compativel.",
      },
    ],
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs / Voz e clonagem",
    sector: "Audio, voz e personalizacao",
    owner: "Setor de Experiencia",
    description:
      "Camada de voz para responder leads por audio, clonar vozes autorizadas e criar experiencias mais humanas.",
    tone: "violet",
    modules: ["Resposta por audio", "Clone digital", "Treinamento de voz", "Midias R2"],
    fields: [
      {
        label: "API key",
        env: "ELEVENLABS_API_KEY",
        kind: "secret",
        requirement: "recommended",
        help: "Token da conta ElevenLabs usada pela ConnectyHub. Vozes, clonagem e recursos liberados por plano ficam no financeiro.",
      },
    ],
  },
  {
    id: "meta",
    name: "App ConnectyHub Meta",
    sector: "OAuth guiado Meta",
    owner: "Manutencao de Credenciais",
    description:
      "Credenciais do app oficial da ConnectyHub no Meta for Developers. Elas liberam o botao Conectar Meta no painel do cliente.",
    tone: "amber",
    modules: ["Facebook Login for Business", "Marketing API", "Webhooks", "App Review"],
    fields: [
      {
        label: "Meta App ID",
        env: "META_APP_ID",
        kind: "identifier",
        requirement: "required",
        section: "App oficial",
        help: "ID do aplicativo Business criado pela ConnectyHub no Meta for Developers.",
      },
      {
        label: "Meta App Secret",
        env: "META_APP_SECRET",
        kind: "secret",
        requirement: "required",
        section: "App oficial",
        help: "Segredo do app Meta. Fica somente no servidor e sera usado para OAuth e appsecret_proof.",
      },
      {
        label: "Graph API version",
        env: "META_GRAPH_API_VERSION",
        kind: "identifier",
        requirement: "recommended",
        section: "App oficial",
        help: "Versao usada nas chamadas Graph API, por exemplo v25.0. Se ficar vazio, usamos o padrao do sistema.",
      },
      {
        label: "Login Configuration ID",
        env: "META_LOGIN_CONFIG_ID",
        kind: "identifier",
        requirement: "recommended",
        section: "OAuth guiado",
        help: "ID da configuracao do Facebook Login for Business usada para pedir permissoes no login guiado.",
      },
      {
        label: "OAuth Redirect URI",
        env: "META_OAUTH_REDIRECT_URI",
        kind: "endpoint",
        requirement: "recommended",
        section: "OAuth guiado",
        help: "URL de retorno cadastrada no app Meta. Usaremos /api/dashboard/integrations/meta/callback quando o fluxo guiado entrar.",
      },
      {
        label: "Business Manager ID",
        env: "META_BUSINESS_ID",
        kind: "identifier",
        requirement: "recommended",
        section: "Revisao e permissao",
        help: "Business Manager/Portfolio dono do app e dos ativos usados na revisao da Meta.",
      },
      {
        label: "Marketing API Tier",
        env: "META_MARKETING_API_TIER",
        kind: "identifier",
        requirement: "optional",
        section: "Revisao e permissao",
        help: "Nivel aprovado da Marketing API, por exemplo development, limited ou full access.",
      },
      {
        label: "App Review status",
        env: "META_APP_REVIEW_STATUS",
        kind: "identifier",
        requirement: "optional",
        section: "Revisao e permissao",
        help: "Status operacional da revisao: teste, em revisao, aprovado ou reprovado.",
      },
      {
        label: "Permissões solicitadas no login Meta",
        env: "META_ENABLED_PERMISSIONS",
        kind: "identifier",
        requirement: "recommended",
        section: "Revisao e permissao",
        multiline: true,
        help: "Escopos pedidos pelo login. Esta lista não comprova aprovação: o servidor consulta as permissões realmente concedidas pela Meta para cada conexão.",
      },
      {
        label: "Webhook Verify Token",
        env: "META_WEBHOOK_VERIFY_TOKEN",
        aliases: ["META_VERIFY_TOKEN"],
        kind: "secret",
        requirement: "optional",
        section: "Webhooks",
        help: "Token que a Meta usa para validar o endpoint de webhook da ConnectyHub.",
      },
      {
        label: "Webhook Callback URL",
        env: "META_WEBHOOK_CALLBACK_URL",
        kind: "endpoint",
        requirement: "optional",
        section: "Webhooks",
        help: "URL cadastrada nos webhooks do app Meta quando ativarmos eventos de leads, paginas, Instagram e anuncios.",
      },
      {
        label: "Access token tecnico",
        env: "META_ACCESS_TOKEN",
        kind: "secret",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: token de teste da ConnectyHub para validar Graph API antes do fluxo OAuth guiado do cliente.",
      },
      {
        label: "Ad Account ID de teste",
        env: "META_AD_ACCOUNT_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: conta de anuncios da ConnectyHub usada apenas para testar leitura e dashboards internos.",
      },
      {
        label: "Meta Pixel ID de teste",
        env: "META_PIXEL_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: pixel usado para validar eventos e conversoes em ambiente da ConnectyHub.",
      },
      {
        label: "Instagram Business ID de teste",
        env: "INSTAGRAM_BUSINESS_ACCOUNT_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: conta Instagram Business da ConnectyHub para testar leitura organica antes da conexao dos clientes.",
      },
      {
        label: "Facebook Page ID de teste",
        env: "FACEBOOK_PAGE_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: pagina da ConnectyHub para testar leitura organica, leads e webhooks.",
      },
      {
        label: "WhatsApp Embedded Signup Configuration ID", env: "META_WHATSAPP_LOGIN_CONFIG_ID", kind: "identifier", requirement: "recommended", section: "WhatsApp oficial",
        help: "Configuração própria do Embedded Signup, com WhatsApp Business Management e Messaging. Diferente da configuração do login de Facebook/Instagram.",
      },
      {
        label: "WhatsApp token de teste interno", env: "META_WHATSAPP_ACCESS_TOKEN", kind: "secret", requirement: "optional", section: "WhatsApp oficial",
        help: "Token do próprio app para o laboratório admin. Nunca é compartilhado com empresas clientes. Tokens temporários exigem renovação.",
      },
      {
        label: "WhatsApp Business Account ID de teste", env: "META_WHATSAPP_WABA_ID", kind: "identifier", requirement: "optional", section: "WhatsApp oficial",
        help: "WABA da ConnectyHub para testes de modelos e mensagens oficiais.",
      },
      {
        label: "WhatsApp Phone Number ID de teste", env: "META_WHATSAPP_PHONE_NUMBER_ID", kind: "identifier", requirement: "optional", section: "WhatsApp oficial",
        help: "ID do remetente oficial de teste, não é o telefone com DDI. Mantenha separado do número UAZAPI.",
      },
    ],
  },
  {
    id: "threads", name: "Threads · publicação social", sector: "Redes sociais", owner: "Administrador da plataforma",
    description: "Credenciais OAuth. A publicação depende das permissões e aprovação da rede; cadastro não comprova liberação.",
    tone: "cyan", modules: ["Redes sociais"], fields: [
      {label:"Client ID",env:"THREADS_CLIENT_ID",kind:"identifier",requirement:"required",help:"Retorno HTTPS: domínio + /api/dashboard/social/threads/callback."},
      {label:"Client Secret",env:"THREADS_CLIENT_SECRET",kind:"secret",requirement:"required",help:"Segredo criptografado no servidor; não aparece no painel do cliente."},
    ],
  },
  {
    id: "x", name: "X · publicação social", sector: "Redes sociais", owner: "Administrador da plataforma",
    description: "Credenciais OAuth. A publicação depende das permissões e aprovação da rede; cadastro não comprova liberação.",
    tone: "cyan", modules: ["Redes sociais"], fields: [
      {label:"Client ID",env:"X_CLIENT_ID",kind:"identifier",requirement:"required",help:"Retorno HTTPS: domínio + /api/dashboard/social/x/callback."},
      {label:"Client Secret",env:"X_CLIENT_SECRET",kind:"secret",requirement:"required",help:"Segredo criptografado no servidor; não aparece no painel do cliente."},
    ],
  },
  {
    id: "linkedin", name: "LinkedIn · publicação social", sector: "Redes sociais", owner: "Administrador da plataforma",
    description: "Credenciais OAuth. A publicação depende das permissões e aprovação da rede; cadastro não comprova liberação.",
    tone: "cyan", modules: ["Redes sociais"], fields: [
      {label:"Client ID",env:"LINKEDIN_CLIENT_ID",kind:"identifier",requirement:"required",help:"Retorno HTTPS: domínio + /api/dashboard/social/linkedin/callback."},
      {label:"Client Secret",env:"LINKEDIN_CLIENT_SECRET",kind:"secret",requirement:"required",help:"Segredo criptografado no servidor; não aparece no painel do cliente."},
    ],
  },
  {
    id: "youtube",
    name: "YouTube · publicação social",
    sector: "Redes sociais",
    owner: "Administrador da plataforma",
    description: "Aplicativo OAuth dedicado ao YouTube, separado do Google Ads. Configuração não comprova verificação Google ou publicação habilitada.",
    tone: "cyan",
    modules: ["Redes sociais", "YouTube Data API"],
    fields: [
      { label: "YouTube OAuth Client ID", env: "YOUTUBE_CLIENT_ID", kind: "identifier", requirement: "required", help: "Cliente Web no Google Cloud com YouTube Data API habilitada. Retorno: domínio da aplicação + /api/dashboard/social/youtube/callback." },
      { label: "YouTube OAuth Client Secret", env: "YOUTUBE_CLIENT_SECRET", kind: "secret", requirement: "required", help: "Segredo do cliente OAuth dedicado ao YouTube. Não exige Developer Token do Google Ads." },
    ],
  },
  {
    id: "tiktok",
    name: "TikTok · publicação social",
    sector: "Redes sociais",
    owner: "Administrador da plataforma",
    description: "Login Kit e Content Posting API. A auditoria e o domínio de entrega de mídias precisam ser validados no portal TikTok.",
    tone: "cyan",
    modules: ["Redes sociais", "TikTok Login Kit"],
    fields: [
      { label: "TikTok Client Key", env: "TIKTOK_CLIENT_KEY", kind: "identifier", requirement: "required", help: "Chave do app com user.info.basic e video.publish. Retorno HTTPS: domínio da aplicação + /api/dashboard/social/tiktok/callback." },
      { label: "TikTok Client Secret", env: "TIKTOK_CLIENT_SECRET", kind: "secret", requirement: "required", help: "Segredo do aplicativo; permanece criptografado no servidor." },
    ],
  },
  {
    id: "google-ads",
    name: "App ConnectyHub Google",
    sector: "OAuth guiado Google",
    owner: "Manutencao de Credenciais",
    description:
      "Credenciais Google da ConnectyHub. Sem um cliente OAuth dedicado, usamos o par já configurado em YouTube. A aprovação e a autorização de cada conta são verificadas separadamente.",
    tone: "cyan",
    modules: ["OAuth Google", "Google Ads API", "GA4", "Search Console", "Business Profile"],
    fields: [
      {
        label: "Google Ads Developer Token (legado)",
        env: "GOOGLE_ADS_DEVELOPER_TOKEN",
        kind: "secret",
        requirement: "optional",
        section: "App oficial",
        help: "Campo legado, dispensável. O Google Ads controla o acesso pelo projeto Google Cloud; não é necessário solicitar um Developer Token.",
      },
      {
        label: "OAuth Client ID",
        env: "GOOGLE_ADS_CLIENT_ID",
        kind: "identifier",
        requirement: "required",
        section: "App oficial",
        help: "Client ID dedicado, se necessário. Sem ele, usamos o par Google configurado em YouTube.",
      },
      {
        label: "OAuth Client Secret",
        env: "GOOGLE_ADS_CLIENT_SECRET",
        kind: "secret",
        requirement: "required",
        section: "App oficial",
        help: "Secret do mesmo Client ID dedicado. Sem Client ID dedicado, usamos o par completo configurado em YouTube.",
      },
      {
        label: "OAuth Redirect URI",
        env: "GOOGLE_OAUTH_REDIRECT_URI",
        kind: "endpoint",
        requirement: "recommended",
        section: "OAuth guiado",
        help: "Opcional: o padrão é /api/dashboard/integrations/google/callback no domínio da plataforma. Esse endereço deve estar cadastrado no projeto Google.",
      },
      {
        label: "Google Cloud Project ID",
        env: "GOOGLE_CLOUD_PROJECT_ID",
        kind: "identifier",
        requirement: "recommended",
        section: "Revisao e permissao",
        help: "ID do projeto Google Cloud onde ficam OAuth consent screen, APIs e credenciais.",
      },
      {
        label: "OAuth Consent status",
        env: "GOOGLE_OAUTH_CONSENT_STATUS",
        kind: "identifier",
        requirement: "optional",
        section: "Revisao e permissao",
        help: "Status da tela de consentimento: teste, publicada, em verificacao ou verificada.",
      },
      {
        label: "Google scopes habilitadas",
        env: "GOOGLE_ENABLED_SCOPES",
        kind: "identifier",
        requirement: "recommended",
        section: "Revisao e permissao",
        multiline: true,
        help: "Somente escopos já habilitados e aprovados para o aplicativo. Novos serviços precisam de revisão antes de serem solicitados aos clientes.",
      },
      { label: "PageSpeed API Key", env: "GOOGLE_PAGESPEED_API_KEY", kind: "secret", requirement: "optional", section: "Velocidade do site", help: "Chave restrita à PageSpeed Insights API. Usada somente pelo servidor para analisar as páginas públicas das operações." },
      {
        label: "Google Ads API version",
        env: "GOOGLE_ADS_API_VERSION",
        kind: "identifier",
        requirement: "optional",
        section: "App oficial",
        help: "Versao da API Google Ads usada nos testes e leituras, por exemplo v24.",
      },
      {
        label: "Login Customer ID / MCC",
        env: "GOOGLE_ADS_LOGIN_CUSTOMER_ID",
        kind: "identifier",
        requirement: "optional",
        section: "App oficial",
        help: "Conta gerente MCC usada no cabecalho login-customer-id quando aplicavel.",
      },
      {
        label: "Refresh token tecnico",
        env: "GOOGLE_ADS_REFRESH_TOKEN",
        kind: "secret",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: refresh token de teste da ConnectyHub. No fluxo real, cada cliente gerara o proprio token pela conexao guiada.",
      },
      {
        label: "Customer ID de teste",
        env: "GOOGLE_ADS_CUSTOMER_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: conta Google Ads da ConnectyHub para validar leitura antes da conexao dos clientes.",
      },
      {
        label: "Google Ads Conversion ID de teste",
        env: "GOOGLE_ADS_CONVERSION_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: ID AW usado para validar tags de conversao em ambiente da ConnectyHub.",
      },
      {
        label: "GA4 Measurement ID de teste",
        env: "GOOGLE_ANALYTICS_MEASUREMENT_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: ID G- usado para validar associacao de eventos e propriedades.",
      },
      {
        label: "GA4 Property ID de teste",
        env: "GOOGLE_ANALYTICS_PROPERTY_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: propriedade GA4 usada para leitura via Analytics Data API quando habilitarmos esse modulo.",
      },
      {
        label: "Search Console site de teste",
        env: "GOOGLE_SEARCH_CONSOLE_SITE_URL",
        kind: "endpoint",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: propriedade Search Console da ConnectyHub para validar leitura organica.",
      },
      {
        label: "Business Profile Account ID de teste",
        env: "GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID",
        kind: "identifier",
        requirement: "optional",
        section: "Teste interno",
        help: "Opcional: conta Google Business Profile para preparar leitura de perfil local e avaliacoes.",
      },
    ],
  },
  {
    id: "google-maps",
    name: "Google Maps / Entrega local",
    sector: "Mapa, geocoding e entrega local",
    owner: "Setor de Catalogo e Logistica",
    description:
      "Credenciais para mostrar mapa, desenhar zonas de entrega local, autocompletar endereco e validar distancia/regiao atendida.",
    tone: "cyan",
    modules: ["Maps JavaScript API", "Places API", "Geocoding API", "Routes API", "Address Validation"],
    fields: [
      {
        label: "Browser API Key",
        env: "GOOGLE_MAPS_BROWSER_API_KEY",
        aliases: ["NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"],
        kind: "public",
        requirement: "required",
        section: "Mapa no painel",
        help: "Chave publica usada no navegador para renderizar o mapa e permitir desenho de zonas. Restrinja por HTTP referrer: connectyhub.com.br, www.connectyhub.com.br e ambiente local.",
      },
      {
        label: "Server API Key",
        env: "GOOGLE_MAPS_SERVER_API_KEY",
        aliases: ["GOOGLE_MAPS_API_KEY"],
        kind: "secret",
        requirement: "recommended",
        section: "Validacao servidor",
        help: "Chave privada usada pelo servidor para Geocoding, Routes e Address Validation. Restrinja por API e, quando possivel, por IP/ambiente de servidor.",
      },
      {
        label: "Map ID",
        env: "GOOGLE_MAPS_MAP_ID",
        aliases: ["NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID"],
        kind: "identifier",
        requirement: "optional",
        section: "Mapa no painel",
        help: "Opcional. ID de estilo do Google Maps para padronizar visual do mapa da ConnectyHub.",
      },
    ],
  },
  {
    id: "supabase",
    name: "Supabase / Banco e Auth",
    sector: "Dados, usuarios e auditoria",
    owner: "Setor de Infraestrutura",
    description:
      "Banco de dados, autenticacao, perfis, leads, empresas, logs, billing e dashboards estruturados.",
    tone: "green",
    modules: ["Auth", "Leads", "Dashboards", "Auditoria", "Multi-tenant"],
    fields: [
      {
        label: "Project URL",
        env: "NEXT_PUBLIC_SUPABASE_URL",
        kind: "endpoint",
        requirement: "required",
        help: "URL publica do projeto Supabase.",
      },
      {
        label: "Publishable key",
        env: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        kind: "public",
        requirement: "required",
        help: "Chave publica para clientes autenticados.",
      },
      {
        label: "Service role key",
        env: "SUPABASE_SECRET_KEY",
        kind: "secret",
        requirement: "required",
        help: "Chave server-side para rotinas administrativas. Nunca expor ao cliente.",
      },
    ],
  },
  {
    id: "r2",
    name: "Cloudflare R2 / Storage",
    sector: "Midias, audios e documentos",
    owner: "Setor de Infraestrutura",
    description:
      "Armazenamento de audios, imagens, anexos, exports, videos de treinamento e artefatos gerados pelos agentes.",
    tone: "violet",
    modules: ["Audios WhatsApp", "Clonagem de voz", "Arquivos de leads", "Backups"],
    fields: [
      {
        label: "Account ID",
        env: "R2_ACCOUNT_ID",
        kind: "identifier",
        requirement: "recommended",
        help: "Conta Cloudflare usada para buckets R2.",
      },
      {
        label: "Endpoint",
        env: "R2_ENDPOINT",
        kind: "endpoint",
        requirement: "recommended",
        help: "Endpoint S3 compativel do R2.",
      },
      {
        label: "Access key ID",
        env: "R2_ACCESS_KEY_ID",
        kind: "secret",
        requirement: "recommended",
        help: "Credencial de acesso ao bucket.",
      },
      {
        label: "Secret access key",
        env: "R2_SECRET_ACCESS_KEY",
        kind: "secret",
        requirement: "recommended",
        help: "Segredo do par de acesso R2.",
      },
      {
        label: "Bucket",
        env: "R2_BUCKET",
        kind: "identifier",
        requirement: "recommended",
        help: "Bucket padrao da ConnectyHub.",
      },
      {
        label: "Public URL",
        env: "R2_PUBLIC_URL",
        kind: "endpoint",
        requirement: "optional",
        help: "URL publica para midias permitidas.",
      },
      {
        label: "API token",
        env: "CLOUDFLARE_R2_API_TOKEN",
        kind: "secret",
        requirement: "optional",
        help: "Token Cloudflare para administracao automatizada.",
      },
    ],
  },
  {
    id: "inngest",
    name: "Inngest / Cron e jobs",
    sector: "Automacoes, filas e rotinas",
    owner: "Setor de Automacao",
    description:
      "Agenda jobs de remarketing, relatorios, agentes autonomos, rotinas de carrinho e tarefas recorrentes.",
    tone: "amber",
    modules: ["Cron", "Remarketing", "Relatorios", "Agentes autonomos"],
    fields: [
      {
        label: "Event key",
        env: "INNGEST_EVENT_KEY",
        kind: "secret",
        requirement: "recommended",
        help: "Chave para publicar eventos no Inngest.",
      },
      {
        label: "Signing key",
        env: "INNGEST_SIGNING_KEY",
        kind: "secret",
        requirement: "recommended",
        help: "Chave de assinatura para validar chamadas.",
      },
    ],
  },
  {
    id: "push",
    name: "VAPID / Push e rastreamento",
    sector: "Notificacoes e leads",
    owner: "Setor de Marketing",
    description:
      "Base para push permission, eventos do navegador, rastreamento de botoes e notificacoes para administradores.",
    tone: "green",
    modules: ["Push web", "Lead tracker", "Eventos de botoes", "Alertas admin"],
    fields: [
      {
        label: "Public key",
        env: "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
        kind: "public",
        requirement: "recommended",
        help: "Chave publica gerada no VAPIDKeys.",
      },
      {
        label: "Private key",
        env: "VAPID_PRIVATE_KEY",
        kind: "secret",
        requirement: "recommended",
        help: "Chave privada usada somente no servidor.",
      },
      {
        label: "Subject",
        env: "VAPID_SUBJECT",
        kind: "identifier",
        requirement: "recommended",
        help: "Contato/subject usado nas notificacoes web push.",
      },
    ],
  },
  {
    id: "asaas",
    name: "Asaas / Checkout WhatsApp",
    sector: "Pagamentos no WhatsApp",
    owner: "Setor Financeiro IA",
    description:
      "Gateway recomendado para contas PF ou PJ dos clientes. A credencial da ConnectyHub valida a plataforma; cada empresa conecta sua propria API Key no painel para receber vendas.",
    tone: "green",
    modules: ["Credencial ConnectyHub", "Link indicado", "API Key por empresa", "Pix WhatsApp", "Checkout cartao", "Webhooks"],
    fields: [
      {
        label: "API Key ConnectyHub",
        env: "ASAAS_PLATFORM_API_KEY",
        aliases: ["ASAAS_API_KEY", "ASAAS_ACCESS_TOKEN"],
        kind: "secret",
        requirement: "recommended",
        help: "API Key da conta Asaas da ConnectyHub usada somente para homologacao, teste tecnico e monitoramento do gateway. Clientes recebem por API Key propria no painel deles.",
      },
      {
        label: "Modo API Key ConnectyHub",
        env: "ASAAS_PLATFORM_MODE",
        aliases: ["ASAAS_ENVIRONMENT"],
        kind: "identifier",
        requirement: "optional",
        help: "Use production para a conta real da ConnectyHub ou sandbox para ambiente de teste. Se vazio, o teste usa production.",
      },
      {
        label: "Conta Asaas ConnectyHub",
        env: "ASAAS_PLATFORM_ACCOUNT_ID",
        kind: "identifier",
        requirement: "optional",
        help: "ID, wallet ou identificador da conta Asaas da ConnectyHub para conferencia administrativa.",
      },
      {
        label: "Link indicado Asaas",
        env: "ASAAS_AFFILIATE_URL",
        aliases: ["NEXT_PUBLIC_ASAAS_AFFILIATE_URL"],
        kind: "endpoint",
        requirement: "recommended",
        help: "URL de indicacao/parceria usada no botao Nao tenho conta. Pode receber UTM e company_id.",
      },
      {
        label: "E-mail de alerta webhook",
        env: "ASAAS_WEBHOOK_ALERT_EMAIL",
        kind: "identifier",
        requirement: "recommended",
        help: "E-mail usado ao provisionar webhooks Asaas nas contas dos clientes. Se vazio, usa o suporte padrao.",
      },
      {
        label: "Webhook billing Asaas",
        env: "ASAAS_PLATFORM_WEBHOOK_URL",
        kind: "endpoint",
        requirement: "recommended",
        help: "URL dedicada aos webhooks de cobranca da ConnectyHub: /api/webhooks/asaas/platform-billing.",
      },
      {
        label: "Webhook token billing Asaas",
        env: "ASAAS_PLATFORM_WEBHOOK_TOKEN",
        aliases: ["ASAAS_WEBHOOK_TOKEN"],
        kind: "secret",
        requirement: "recommended",
        help: "Token configurado no webhook Asaas para validar eventos de planos e assinaturas da ConnectyHub.",
      },
      {
        label: "API base Asaas",
        env: "ASAAS_API_BASE_URL",
        kind: "endpoint",
        requirement: "optional",
        help: "Opcional. Sobrescreve a API Asaas de producao em homologacao ou ambiente especifico.",
      },
      {
        label: "API base sandbox Asaas",
        env: "ASAAS_SANDBOX_API_BASE_URL",
        kind: "endpoint",
        requirement: "optional",
        help: "Opcional. Sobrescreve a API Asaas sandbox quando a conexao da empresa estiver em modo teste.",
      },
    ],
  },
  {
    id: "pagbank",
    name: "PagBank / Checkout WhatsApp",
    sector: "Pagamentos no WhatsApp",
    owner: "Setor Financeiro IA",
    description:
      "Aplicativo Connect Authorization da ConnectyHub. O botao principal abre a autorizacao oficial PagBank; o link afiliado fica separado para abertura de conta.",
    tone: "green",
    modules: ["Link afiliado", "OAuth Connect", "Pix", "QR Code", "Webhooks"],
    fields: [
      {
        label: "Client ID",
        env: "PAGBANK_CLIENT_ID",
        aliases: ["PAGSEGURO_CLIENT_ID"],
        kind: "identifier",
        requirement: "required",
        help: "Client ID do aplicativo PagBank Connect Authorization criado para a ConnectyHub.",
      },
      {
        label: "Client Secret",
        env: "PAGBANK_CLIENT_SECRET",
        aliases: ["PAGSEGURO_CLIENT_SECRET"],
        kind: "secret",
        requirement: "required",
        help: "Client Secret do aplicativo PagBank. Fica somente no servidor da ConnectyHub.",
      },
      {
        label: "Token do app PagBank",
        env: "PAGBANK_CONNECT_TOKEN",
        aliases: ["PAGBANK_AUTHORIZATION_TOKEN", "PAGBANK_APP_TOKEN", "PAGSEGURO_AUTH_TOKEN", "PAGSEGURO_CONNECT_TOKEN"],
        kind: "secret",
        requirement: "required",
        help: "Token Bearer usado pela API PagBank para trocar o code OAuth por access token e renovar refresh tokens.",
      },
      {
        label: "Redirect URI",
        env: "PAGBANK_REDIRECT_URI",
        aliases: ["PAGSEGURO_REDIRECT_URI"],
        kind: "endpoint",
        requirement: "recommended",
        help: "URL de retorno cadastrada no app PagBank: https://www.connectyhub.com.br/api/dashboard/sales-catalog/payments/pagbank/callback.",
      },
      {
        label: "Link afiliado PagBank",
        env: "PAGBANK_AFFILIATE_CONNECT_URL",
        kind: "endpoint",
        requirement: "recommended",
        help: "URL oficial de afiliado/parceria. Pode incluir placeholders {continueUrl}, {authorizationUrl}, {state} e {companyId}.",
      },
      {
        label: "Ambiente PagBank",
        env: "PAGBANK_ENVIRONMENT",
        aliases: ["PAGSEGURO_ENVIRONMENT"],
        kind: "identifier",
        requirement: "optional",
        help: "Use production para venda real ou sandbox para homologacao.",
      },
      {
        label: "Webhook token PagBank",
        env: "PAGBANK_WEBHOOK_TOKEN",
        aliases: ["PAGBANK_CONNECT_TOKEN", "PAGBANK_AUTHORIZATION_TOKEN", "PAGSEGURO_CONNECT_TOKEN"],
        kind: "secret",
        requirement: "recommended",
        help: "Token usado para validar notificacoes recebidas em /api/webhooks/pagbank.",
      },
      {
        label: "Webhooks sem assinatura",
        env: "PAGBANK_ALLOW_UNSIGNED_WEBHOOKS",
        kind: "identifier",
        requirement: "optional",
        help: "Use true apenas em homologacao quando o PagBank ainda nao estiver enviando assinatura verificavel.",
      },
    ],
  },
  {
    id: "mercado-pago",
    name: "Mercado Pago / Checkout WhatsApp (standby)",
    sector: "Pagamentos no WhatsApp",
    owner: "Setor Financeiro IA",
    description:
      "Aplicativo OAuth preservado para reativacao futura. A conexao fica oculta no painel do cliente enquanto o rollout principal usa PagBank.",
    tone: "cyan",
    modules: ["OAuth guiado", "Pix", "Cartao", "Checkout transparente", "Webhooks"],
    fields: [
      {
        label: "Client ID / App ID",
        env: "MERCADO_PAGO_CLIENT_ID",
        kind: "identifier",
        requirement: "required",
        help: "ID/App ID do aplicativo Mercado Pago criado no Mercado Pago Developers. Nao use e-mail da conta, Access Token nem Public Key.",
      },
      {
        label: "Client Secret",
        env: "MERCADO_PAGO_CLIENT_SECRET",
        kind: "secret",
        requirement: "required",
        help: "Client Secret do aplicativo Mercado Pago. Fica somente no servidor da ConnectyHub.",
      },
      {
        label: "Redirect URI",
        env: "MERCADO_PAGO_REDIRECT_URI",
        kind: "endpoint",
        requirement: "recommended",
        help: "URL de retorno cadastrada no app Mercado Pago: https://www.connectyhub.com.br/api/dashboard/sales-catalog/payments/mercado-pago/callback.",
      },
      {
        label: "Webhook signature",
        env: "MERCADO_PAGO_WEBHOOK_SECRET",
        kind: "secret",
        requirement: "recommended",
        help: "Assinatura secreta configurada no webhook do Mercado Pago para validar notificacoes de pagamento.",
      },
      {
        label: "Modo teste OAuth",
        env: "MERCADO_PAGO_TEST_TOKEN",
        kind: "identifier",
        requirement: "optional",
        help: "Use true apenas em sandbox. Em producao deixe vazio ou false.",
      },
    ],
  },
  {
    id: "pagbank-billing",
    name: "PagBank / Cobranca ConnectyHub",
    sector: "Assinaturas e creditos",
    owner: "Setor Financeiro IA",
    description:
      "Credenciais da conta CNPJ PagBank da ConnectyHub usadas para cobrar planos, pacotes e creditos dos clientes da plataforma.",
    tone: "green",
    modules: ["Pix de planos", "Creditos extras", "Webhooks de billing", "Conta CNPJ"],
    fields: [
      {
        label: "Access Token CNPJ",
        env: "PAGBANK_BILLING_ACCESS_TOKEN",
        aliases: ["PAGBANK_BILLING_AUTHORIZATION_TOKEN", "PAGBANK_BILLING_APP_TOKEN"],
        kind: "secret",
        requirement: "required",
        help: "Token de producao da conta CNPJ PagBank da ConnectyHub. Usado somente no servidor para cobrar planos e creditos.",
      },
      {
        label: "Modo cobranca PagBank",
        env: "PAGBANK_BILLING_MODE",
        kind: "identifier",
        requirement: "optional",
        help: "Use production para cobranca real. Use sandbox apenas em homologacao.",
      },
      {
        label: "Webhook billing PagBank",
        env: "PAGBANK_BILLING_WEBHOOK_URL",
        kind: "endpoint",
        requirement: "recommended",
        help: "URL dedicada aos webhooks de cobranca da plataforma: /api/webhooks/pagbank/platform-billing.",
      },
      {
        label: "Webhook token billing",
        env: "PAGBANK_BILLING_WEBHOOK_TOKEN",
        kind: "secret",
        requirement: "recommended",
        help: "Token usado para validar notificacoes PagBank da cobranca da ConnectyHub.",
      },
      {
        label: "Soft descriptor",
        env: "PAGBANK_BILLING_SOFT_DESCRIPTOR",
        kind: "identifier",
        requirement: "optional",
        help: "Texto curto da ConnectyHub para identificacao no pagamento, limitado a 17 caracteres quando usado pelo PagBank.",
      },
      {
        label: "Public Key cartao",
        env: "PAGBANK_BILLING_PUBLIC_KEY",
        kind: "public",
        requirement: "recommended",
        help: "Chave publica da conta CNPJ PagBank usada no SDK do checkout transparente para criptografar cartoes.",
      },
      {
        label: "Sessao 3DS URL",
        env: "PAGBANK_BILLING_3DS_SESSION_URL",
        kind: "endpoint",
        requirement: "optional",
        help: "Endpoint do PagBank para criar sessoes 3DS. Padrao: https://sdk.pagseguro.com/checkout-sdk/sessions em producao.",
      },
      {
        label: "Ambiente SDK cartao",
        env: "PAGBANK_BILLING_SDK_ENV",
        kind: "identifier",
        requirement: "optional",
        help: "Use PROD em producao e SANDBOX em homologacao para o SDK PagBank de cartao e 3DS.",
      },
      {
        label: "API Base URL billing",
        env: "PAGBANK_BILLING_API_BASE_URL",
        kind: "endpoint",
        requirement: "optional",
        help: "Opcional. Sobrescreve a API PagBank padrao em homologacao ou ambiente especifico.",
      },
    ],
  },
  {
    id: "mercado-pago-billing",
    name: "Mercado Pago / Cobranca ConnectyHub",
    sector: "Assinaturas e creditos",
    owner: "Setor Financeiro IA",
    description:
      "Credenciais da conta Mercado Pago da ConnectyHub usadas para cobrar mensalidade, pacotes e creditos excedentes dos clientes da plataforma.",
    tone: "amber",
    modules: ["Assinaturas", "Pix Automatico", "Creditos extras", "Webhooks de billing"],
    fields: [
      {
        label: "Access Token ConnectyHub",
        env: "MERCADO_PAGO_BILLING_ACCESS_TOKEN",
        kind: "secret",
        requirement: "required",
        help: "Access Token de producao da conta Mercado Pago da ConnectyHub. Usado somente no servidor para assinaturas, Pix Automatico e pagamentos da plataforma.",
      },
      {
        label: "Public Key ConnectyHub",
        env: "MERCADO_PAGO_BILLING_PUBLIC_KEY",
        kind: "public",
        requirement: "recommended",
        help: "Public Key da conta Mercado Pago da ConnectyHub para experiencias de checkout que precisarem de chave publica.",
      },
      {
        label: "Refresh Token ConnectyHub",
        env: "MERCADO_PAGO_BILLING_REFRESH_TOKEN",
        kind: "secret",
        requirement: "recommended",
        help: "Refresh Token salvo automaticamente ao conectar a conta Mercado Pago da ConnectyHub por OAuth. Mantem a cobranca funcionando quando o access token expira.",
      },
      {
        label: "Conta Mercado Pago ConnectyHub",
        env: "MERCADO_PAGO_BILLING_ACCOUNT_ID",
        kind: "identifier",
        requirement: "optional",
        help: "ID da conta Mercado Pago conectada para receber mensalidades e creditos da ConnectyHub.",
      },
      {
        label: "Expiracao do token billing",
        env: "MERCADO_PAGO_BILLING_TOKEN_EXPIRES_AT",
        kind: "identifier",
        requirement: "optional",
        help: "Data ISO salva automaticamente para renovacao segura do token OAuth da conta recebedora.",
      },
      {
        label: "Webhook billing",
        env: "MERCADO_PAGO_BILLING_WEBHOOK_URL",
        kind: "endpoint",
        requirement: "recommended",
        help: "URL dedicada aos webhooks de cobranca da plataforma: /api/webhooks/mercado-pago/platform-billing.",
      },
      {
        label: "Webhook secret billing",
        env: "MERCADO_PAGO_BILLING_WEBHOOK_SECRET",
        kind: "secret",
        requirement: "recommended",
        help: "Assinatura secreta do webhook dedicado a cobranca da ConnectyHub: /api/webhooks/mercado-pago/platform-billing.",
      },
      {
        label: "Modo cobranca",
        env: "MERCADO_PAGO_BILLING_MODE",
        kind: "identifier",
        requirement: "optional",
        help: "Use production para cobranca real. Use sandbox apenas nos testes de assinatura e pagamento.",
      },
    ],
  },
];

export function getMaintenanceVaultSnapshot(options: { storedCredentials?: MaintenanceStoredCredential[] } = {}): MaintenanceVaultSnapshot {
  const storedCredentials = buildStoredCredentialMap(options.storedCredentials ?? []);
  const integrations = sortMaintenanceIntegrations(
    maintenanceIntegrations.map((integration) => buildIntegrationSnapshot(integration, storedCredentials)),
  );
  const fields = integrations.flatMap((integration) => integration.fields);
  const uazapiConfig = getUazapiConfig();

  const configuredFields = fields.filter((field) => field.configured).length;
  const missingRequired = integrations.reduce((total, integration) => total + integration.missingRequired, 0);

  return {
    generatedAt: new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "medium",
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
    environment: process.env.NODE_ENV || "unknown",
    summary: {
      integrations: integrations.length,
      readyIntegrations: integrations.filter((integration) => integration.status === "online").length,
      warningIntegrations: integrations.filter((integration) => integration.status === "warning").length,
      criticalIntegrations: integrations.filter((integration) => integration.status === "critical").length,
      fields: fields.length,
      configuredFields,
      missingRequired,
      uazapiOperations: uazapiOperations.length,
    },
    integrations,
    diagnostics: [
      {
        label: "Server URL Uazapi",
        value: uazapiConfig.baseUrl,
        detail: "URL do servidor da conta UazapiGO usada pelo gateway da ConnectyHub.",
        status: uazapiConfig.baseUrl ? "online" : "critical",
      },
      {
        label: "Catalogo Uazapi importado",
        value: `${uazapiOperations.length} operacoes`,
        detail: "Operacoes catalogadas para WhatsApp, instancias, grupos, contatos, midias e webhooks.",
        status: uazapiOperations.length > 100 ? "online" : "warning",
      },
      {
        label: "Chave interna do console",
        value: process.env.CONNECTYHUB_INTERNAL_API_KEY ? "Configurada" : "Ausente",
        detail: "Protege a execucao de operacoes administrativas no gateway.",
        status: process.env.CONNECTYHUB_INTERNAL_API_KEY ? "online" : "critical",
      },
      {
        label: "Instancias e webhooks",
        value: uazapiConfig.webhookUrl ?? "Aguardando NEXT_PUBLIC_APP_URL",
        detail: "Serao gerados no fluxo Conectar WhatsApp, por cliente e por numero conectado.",
        status: uazapiConfig.webhookUrl ? "online" : "warning",
      },
    ],
  };
}

function sortMaintenanceIntegrations(integrations: IntegrationSnapshot[]) {
  const priority = new Map([
    ["meta", 0],
    ["google-ads", 1],
    ["google-maps", 2],
    ["asaas", 3],
  ]);

  return [...integrations].sort((left, right) => {
    const leftPriority = priority.get(left.id) ?? 100;
    const rightPriority = priority.get(right.id) ?? 100;

    if (leftPriority !== rightPriority) {
      return leftPriority - rightPriority;
    }

    return maintenanceIntegrations.findIndex((integration) => integration.id === left.id)
      - maintenanceIntegrations.findIndex((integration) => integration.id === right.id);
  });
}

function buildIntegrationSnapshot(integration: IntegrationDefinition, storedCredentials: StoredCredentialMap): IntegrationSnapshot {
  const fields = integration.fields.map((field) => {
    const direct = buildCredentialSnapshot(integration.id, field, storedCredentials);
    const source = resolveMaintenanceFieldSource(integration.id, field.env, (id, env) => {
      const definition = maintenanceIntegrations.find((item) => item.id === id)?.fields.find((item) => item.env === env);
      return definition ? buildCredentialSnapshot(id, definition, storedCredentials).source : "missing";
    });
    return { ...direct, directSource: direct.source, source, configured: source !== "missing" };
  });
  const requiredFields = fields.filter((field) => field.requirement === "required");
  const missingRequired = requiredFields.filter((field) => !field.configured).length;
  const configuredFields = fields.filter((field) => field.configured).length;
  const requiredReadiness =
    requiredFields.length === 0
      ? configuredFields > 0
        ? 100
        : 0
      : Math.round(((requiredFields.length - missingRequired) / requiredFields.length) * 100);

  return {
    ...integration,
    fields,
    configuredFields,
    missingRequired,
    readiness: requiredReadiness,
    status: resolveIntegrationStatus(requiredFields.length, missingRequired, configuredFields),
  };
}

function buildCredentialSnapshot(
  integrationId: string,
  field: CredentialDefinition,
  storedCredentials: StoredCredentialMap,
): CredentialSnapshot {
  const stored = resolveStoredCredential(integrationId, field, storedCredentials);
  const resolved = resolveEnvValue(field);
  const environmentConfigured = Boolean(resolved.value);

  if (stored) {
    return {
      ...field,
      configured: true,
      displayValue: stored.value_preview,
      resolvedEnv: stored.env_name,
      source: "vault",
      environmentConfigured,
    };
  }

  return {
    ...field,
    configured: Boolean(resolved.value),
    displayValue: resolved.value ? maskValue(resolved.value, field.kind) : "Nao configurado",
    resolvedEnv: resolved.env,
    source: resolved.value ? "environment" : "missing",
    environmentConfigured,
  };
}

function buildStoredCredentialMap(credentials: MaintenanceStoredCredential[]) {
  const map: StoredCredentialMap = new Map();

  credentials.forEach((credential) => {
    if (credential.integration_id && credential.env_name && credential.value_preview) {
      map.set(getStoredCredentialKey(credential.integration_id, credential.env_name), credential);
    }
  });

  return map;
}

function resolveStoredCredential(
  integrationId: string,
  field: CredentialDefinition,
  storedCredentials: StoredCredentialMap,
) {
  const envNames = [field.env, ...(field.aliases ?? [])];

  for (const envName of envNames) {
    const credential = storedCredentials.get(getStoredCredentialKey(integrationId, envName));

    if (credential) {
      return credential;
    }
  }

  return null;
}

function getStoredCredentialKey(integrationId: string, envName: string) {
  return `${integrationId}:${envName}`;
}

function resolveIntegrationStatus(requiredCount: number, missingRequired: number, configuredFields: number): StatusTone {
  if (requiredCount > 0 && missingRequired === 0) {
    return "online";
  }

  if (requiredCount > 0 && missingRequired < requiredCount) {
    return "warning";
  }

  if (requiredCount > 0) {
    return "critical";
  }

  return configuredFields > 0 ? "online" : "idle";
}

function resolveEnvValue(field: CredentialDefinition): { env: string; value: string | undefined } {
  const envNames = [field.env, ...(field.aliases ?? [])];

  for (const envName of envNames) {
    const value = process.env[envName];
    if (value && value.trim()) {
      return { env: envName, value };
    }
  }

  return { env: field.env, value: undefined };
}

function maskValue(value: string, kind: CredentialKind) {
  if (kind === "endpoint") {
    return value.length > 72 ? `${value.slice(0, 46)}...${value.slice(-18)}` : value;
  }

  if (kind === "identifier" && value.length <= 24) {
    return value;
  }

  if (kind === "public") {
    return value.length > 18 ? `${value.slice(0, 10)}...${value.slice(-6)}` : value;
  }

  if (value.length <= 8) {
    return "********";
  }

  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}
