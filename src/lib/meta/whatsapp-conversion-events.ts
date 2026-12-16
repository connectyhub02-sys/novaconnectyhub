/** Event names accepted by the Conversions API for Business Messaging (Meta docs, Graph v27.0). */
export const whatsappConversionEvents = [
  "Purchase", "LeadSubmitted", "InitiateCheckout", "AddToCart", "ViewContent", "OrderCreated", "OrderShipped",
  "OrderDelivered", "OrderCanceled", "OrderReturned", "CartAbandoned", "QualifiedLead", "RatingProvided", "ReviewProvided",
] as const;
