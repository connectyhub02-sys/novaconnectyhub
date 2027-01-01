/**
 * What every number of the panel listens to. One list for every place that registers the webhook: a copy
 * without "status_posts" used to erase the delivery of the contacts' Status at each sync.
 */
export const panelWebhookEvents = [
  "messages", "messages_update", "connection", "history", "presence", "chats", "contacts", "groups",
  "labels", "chat_labels", "newsletter_messages", "call", "status_posts",
];
