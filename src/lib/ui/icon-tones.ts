/**
 * Cor dos ícones pela função de cada controle, para a pessoa reconhecer o assunto sem ler.
 * Segue as cores dos grupos do menu (panelGroupTones). A cor do ícone nunca indica ligado/desligado:
 * o estado continua no interruptor e na seleção azul. Verde fica reservado a status e WhatsApp.
 */
export const iconTones = {
  /** Atendimento, presença e leitura das mensagens. */
  atendimento: { color: "#0D9488", soft: "#F0FDFA" },
  /** Loja, produtos e vendas. */
  vendas: { color: "#D97706", soft: "#FFFBEB" },
  /** Horários, esperas e tempos. */
  tempo: { color: "#EA580C", soft: "#FFF7ED" },
  /** Voz e áudio. */
  voz: { color: "#C026D3", soft: "#FDF4FF" },
  /** Texto e formato da resposta. */
  conversa: { color: "#2563EB", soft: "#EFF6FF" },
  /** Tom, estilo e jeito de falar. */
  estilo: { color: "#DB2777", soft: "#FDF2F8" },
  /** Emojis, reações e figurinhas. */
  emoji: { color: "#CA8A04", soft: "#FEFCE8" },
  /** Entrega, frete e endereços. */
  logistica: { color: "#0891B2", soft: "#ECFEFF" },
  /** Fotos, vídeos e documentos. */
  midia: { color: "#0284C7", soft: "#F0F9FF" },
  /** IA, aprendizado e memória. */
  aprendizado: { color: "#7C3AED", soft: "#F5F3FF" },
  /** Identidade, nome e assinatura. */
  identidade: { color: "#4F46E5", soft: "#EEF2FF" },
  /** Proteções e chamar humano. */
  alerta: { color: "#E11D48", soft: "#FFF1F2" },
  neutro: { color: "#475569", soft: "#F1F5F9" },
} as const;

export type IconTone = keyof typeof iconTones;
