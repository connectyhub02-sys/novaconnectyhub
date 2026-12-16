import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import { isSalesCatalogDisplayableProduct } from "@/lib/sales-catalog/shared";
import { getCommerceOfferPrice } from "@/lib/sales-catalog/commerce-offers";

export type Method = "pix" | "card";
export type Selection = { productId:string; quantity:number };
export type Quote = { lines:(Selection & {title:string; cents:number; sku:string|null})[]; subtotal:number; delivery:boolean; methods:Method[] };
export type Row = Record<string,unknown>;
export const formatBRL = (cents:number) => (cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}).replace(/\u00a0/g," ");
const normalize = (s:string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();

export function readSelection(raw:unknown):Selection[] {
  if (!Array.isArray(raw) || !raw.length || raw.length>12) return [];
  const ids=new Set<string>();
  const rows: Selection[]=[];
  for(const line of raw){
    if(typeof line?.productId!=="string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(line.productId) ||
      !Number.isSafeInteger(line.quantity) || line.quantity<1 || line.quantity>99 || ids.has(line.productId))return [];
    ids.add(line.productId);
    rows.push({productId:line.productId,quantity:line.quantity});
  }
  return rows;
}

// Payment is an explicit, narrow reply to a delivered quote, never a model flag.
export function paymentChoice(text:string):Method|null {
  const value=normalize(text).replace(/[.!]+$/,"").replace(/[, ]+/g," ").trim();
  const match=value.match(/^(?:(?:sim|ok|confirmo(?: o pedido)?|pode fechar|pode ser|quero|prefiro|vou|manda|me manda|pode mandar|pode enviar) )?(?:(?:pagar|o link|o pagamento) )?(?:(?:via|por|com|no|pelo|o|com o|por meio de) )?(pix|cartao(?: de credito)?|credito)(?: (?:por favor|pfv|obrigad[oa]))?$/);
  return !match?null:match[1]==="pix"?"pix":"card";
}
export function asksForOrder(text:string) {
  const value=normalize(text);
  return !/\b(?:nao|cancela\w*|or[cç]amento|simulacao|so quero saber|apenas consultar|ja paguei)\b/.test(value) &&
    /\b(?:comprar|compro|vou levar|quero|pedido|fechar|finalizar|adiciona\w*|incluir|inclui\w*|troca\w*|retira\w*|levar|pagar|me ve|separa\w*|manda|unidades?|unid|pecas?|dois|duas|tres|quatro|cinco|\d{1,2})\b/.test(value);
}

export function quoteCart(request:Selection[], items:ClientSalesCatalogItem[], methods:Method[], defaultCheckout:boolean):Quote|null {
  if (!request.length || !methods.length || items.length!==request.length) return null;
  const lines:Quote["lines"]=[];
  for (const row of request) {
    const item=items.find(p=>p.id===row.productId);
    if(!item || !isSalesCatalogDisplayableProduct(item) || item.status!=="active" ||
       item.salesDestination!=="connectyhub_checkout" || (!item.actionVersion && !defaultCheckout) ||
       item.currency!=="BRL" || item.billingCycle==="recurring" || item.fulfillment.mode==="subscription" ||
       item.fulfillment.schedulingRequired || item.foodComposition?.enabled || /https?:\/\//i.test(item.title))return null;
    const variants=item.skus.filter(s=>s.status==="active");
    if((item.skus.length || item.attributes.some(a=>a.values.length>1)) && variants.length!==1)return null;
    const sku=variants[0];
    if(sku && (!sku.id || sku.currency!=="BRL" || sku.stockStatus==="out_of_stock" ||
       sku.stockQuantity!=null && sku.stockQuantity<row.quantity))return null;
    const inventory=item.inventory;
    if(!inventory.allowBackorder && (inventory.status==="out_of_stock" || inventory.quantity!=null && inventory.quantity<row.quantity))return null;
    const cents=Math.round((getCommerceOfferPrice(item)??0)*100);
    if(!Number.isSafeInteger(cents) || cents<1)return null;
    lines.push({...row,title:item.title,cents,sku:variants[0]?.id??null});
  }
  const subtotal=lines.reduce((sum,l)=>sum+l.cents*l.quantity,0);
  if(!Number.isSafeInteger(subtotal) || items.some(i=>Boolean(i.platformProductId)!==Boolean(items[0].platformProductId)))return null;
  return {lines,subtotal,delivery:items.some(i=>i.fulfillment.mode==="physical"),methods};
}

export function quoteText(quote:Quote) {
  const lines=quote.lines.map(l=>l.quantity+" × "+l.title+" — "+formatBRL(l.quantity*l.cents));
  const question=quote.methods.length>1?"Se estiver tudo certo, prefere pagar por Pix ou cartão de crédito?":
    quote.methods[0]==="pix"?"Se estiver tudo certo, responda “Pix” para continuar.":"Se estiver tudo certo, responda “cartão” para continuar.";
  return [...lines,"Subtotal dos itens "+formatBRL(quote.subtotal)+".",
    ...(quote.delivery?["Você confere o frete e o total antes de pagar."]:[]),question].join("\n");
}

export function sameQuote(a:Quote,b:Quote) {
  return a.subtotal===b.subtotal && a.delivery===b.delivery && a.lines.length===b.lines.length &&
    a.lines.every((l,i)=>l.productId===b.lines[i].productId && l.quantity===b.lines[i].quantity &&
      l.cents===b.lines[i].cents && l.title===b.lines[i].title && l.sku===b.lines[i].sku);
}
