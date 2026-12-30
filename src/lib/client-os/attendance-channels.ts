export const attendanceChannels = {
  whatsapp: "WhatsApp",
  instagram_direct: "Instagram Direct",
  facebook_messenger: "Messenger",
} as const;

export function isSocialChat(channel?: string | null): channel is "instagram_direct" | "facebook_messenger" {
  return channel === "instagram_direct" || channel === "facebook_messenger";
}

export function socialChat(row: {provider: string; channel: string; whatsapp_instance_id: string | null}) {
  return row.provider === "meta" && !row.whatsapp_instance_id && isSocialChat(row.channel);
}

export function attendanceLabel(channel?: string | null) {
  return isSocialChat(channel) ? attendanceChannels[channel] : channel === "whatsapp" ? "WhatsApp" : channel === "meta_lead_ads" ? "Formulário da Meta" : "Outros";
}
