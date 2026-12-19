/** Client-safe shape of a product ConnectyHub sells to its users. */
export type StorefrontProduct = { id: string; name: string; description: string | null; price: number; recurring: boolean; featured: boolean; image: string | null };

export const storefrontPurchaseHref = (id: string) => `/dashboard/meus-produtos/comprar/${id}`;
