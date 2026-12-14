import {
  Activity, Archive, BadgeCheck, Bell, Bot, Boxes, Building2, CalendarDays, Captions, ChartColumn, CircleHelp, CircleX,
  Clock3, Eye, FilePen, FileText, Flame, FolderTree, Globe2, History, Image, LayoutGrid, Layers, Link2, ListChecks,
  MapPin, Megaphone, MessageCircle, MessagesSquare, Mic, MousePointerClick, Package, Percent, Plug, Radio, Receipt,
  Search, Send, Settings, ShieldCheck, ShoppingCart, SlidersHorizontal, Smartphone, Snowflake, Sparkles, Store, Tag,
  Target, Thermometer, Truck, Undo2, Users, UsersRound, Video, Wallet, Wifi, WifiOff, Workflow, Zap,
  Brain, Briefcase, Code, Coins, CreditCard, HeartHandshake, KeyRound, LayoutTemplate, Play,
  type LucideIcon,
} from "lucide-react";
import type { IconTone } from "./icon-tones";

/**
 * Ícone e cor de uma aba ou submenu a partir do nome dele, para todo o painel seguir o mesmo padrão
 * sem precisar escolher ícone em cada tela. A primeira regra que combina vence; sem regra, fica sem ícone.
 */
const rules: Array<[RegExp, LucideIcon, IconTone]> = [
  [/^(todos|tudo|todas|geral|resumo|visao geral|todos os status)$/, LayoutGrid, "neutro"],
  [/campanha|anuncio|\bads\b|disparo/, Megaphone, "estilo"],
  [/perguntas/, ListChecks, "conversa"],
  [/importar com ia|gerar com ia/, Sparkles, "aprendizado"],
  [/aprendiz|memoria/, Brain, "aprendizado"],
  [/^detalhes/, Sparkles, "emoji"],
  [/^atividade|profiss/, Briefcase, "vendas"],
  [/^conversa/, MessagesSquare, "conversa"],
  [/apos a compra|pos-venda|pos venda/, HeartHandshake, "vendas"],
  [/^contas|conectad[ao]s$/, Plug, "identidade"],
  [/modelo|template/, LayoutTemplate, "conversa"],
  [/contato|equipe|membro/, Users, "atendimento"],
  [/etiqueta/, Tag, "atendimento"],
  [/respostas rapidas|atalho/, Zap, "tempo"],
  [/credito|saldo/, Coins, "vendas"],
  [/plano|assinatura do plano|cartao/, CreditCard, "vendas"],
  [/fatura|recibo|nota fiscal/, Receipt, "vendas"],
  [/webhook|api\b|chaves|token|desenvolvedor/, KeyRound, "identidade"],
  [/codigo|script/, Code, "identidade"],
  [/execuc/, Play, "tempo"],
  [/whatsapp/, MessageCircle, "atendimento"],
  [/quente/, Flame, "alerta"],
  [/morno|sem temperatura/, Thermometer, "tempo"],
  [/frio/, Snowflake, "midia"],
  [/reembolso/, Undo2, "alerta"],
  [/perdid|cancelad|falha|erro|abandonad|esgotad|indisponivel/, CircleX, "alerta"],
  [/arquivad|arquivar/, Archive, "neutro"],
  [/rascunho/, FilePen, "neutro"],
  [/convertid|ganho|pagos?$|recebido|qualificados?$|vip/, BadgeCheck, "vendas"],
  [/^novos?$|novo pedido|cadastrar/, Sparkles, "conversa"],
  [/nao lidas|em atendimento|aguardando/, Eye, "atendimento"],
  [/qualifica|playbook|crm/, Target, "vendas"],
  [/lead|interesse|decisor|dor$|objec|cliente/, Users, "atendimento"],
  [/grupo/, UsersRound, "atendimento"],
  [/atendimento|conversa|chat|mensage|duvida|sala de/, MessagesSquare, "atendimento"],
  [/carrinho|checkout|pedido/, ShoppingCart, "vendas"],
  [/comiss|desconto|aumento/, Percent, "vendas"],
  [/pagamento|financeiro|investimento|valor|faturamento|split/, Wallet, "vendas"],
  [/preco|variac/, Tag, "vendas"],
  [/estoque/, Boxes, "vendas"],
  [/categoria/, FolderTree, "vendas"],
  [/loja integrada|shopify|woocommerce|nuvemshop|tray|wix|marketplace|anota ai|ifood|integra|planilha/, Plug, "identidade"],
  [/loja|vitrine|revenda|vend/, Store, "vendas"],
  [/produto|ite(m|ns)|catalogo|cardapio|servico/, Package, "vendas"],
  [/entrega|frete|envio|galpao|cep/, Truck, "logistica"],
  [/endereco|localiza|sede|unidade/, MapPin, "logistica"],
  [/agenda|calendario/, CalendarDays, "tempo"],
  [/horario|prazo|tempo|historico de horario/, Clock3, "tempo"],
  [/histori/, History, "neutro"],
  [/prompt|^ia\b|agente|aprend|estrategia/, Bot, "aprendizado"],
  [/comportamento/, SlidersHorizontal, "aprendizado"],
  [/automac|fluxo|follow/, Workflow, "aprendizado"],
  [/voz|audio/, Mic, "voz"],
  [/video|reels/, Video, "midia"],
  [/foto|imagem|midia|criativo/, Image, "midia"],
  [/arquivo|documento|pdf|informac/, FileText, "midia"],
  [/legenda/, Captions, "conversa"],
  [/postage|publica|envios/, Send, "estilo"],
  [/canal|canais|status do|stories/, Radio, "estilo"],
  [/metrica|resultado|analise|diagnostic|relatorio|desempenho|views/, ChartColumn, "identidade"],
  [/clique/, MousePointerClick, "identidade"],
  [/link|pagina/, Link2, "identidade"],
  [/notifica|alerta|aviso/, Bell, "alerta"],
  [/seguranca|protec|permiss/, ShieldCheck, "alerta"],
  [/^online|^conectado|^ativo$/, Wifi, "atendimento"],
  [/offline|nao conectado|conectando|pausad/, WifiOff, "neutro"],
  [/dispositivo|celular|^ip$/, Smartphone, "neutro"],
  [/origem|site|dominio/, Globe2, "identidade"],
  [/empresa|negocio/, Building2, "identidade"],
  [/tarefa|checklist|perguntas/, ListChecks, "conversa"],
  [/busca|pesquisa|consulta/, Search, "identidade"],
  [/ajuda|faq/, CircleHelp, "neutro"],
  [/estrutura|camada/, Layers, "neutro"],
  [/configura|ajuste|sistema|regras|^modo$/, Settings, "neutro"],
  [/^status/, Activity, "neutro"],
];

export function normalizeLabel(label: string) {
  return label.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function resolveLabelIcon(label: string): { icon: LucideIcon; tone: IconTone } | null {
  const text = normalizeLabel(label);
  for (const [pattern, icon, tone] of rules) if (pattern.test(text)) return { icon, tone };
  return null;
}
