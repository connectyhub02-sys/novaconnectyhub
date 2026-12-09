import {getManagedCatalog,publicProduct} from '@/lib/intelligence/managed-catalog';
export const dynamic='force-dynamic';
export async function GET(){
 try{const {products,observedAt}=await getManagedCatalog();return Response.json({observedAt,total:products.length,products:products.map(publicProduct)},{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({error:'Catálogo temporariamente indisponível.'},{status:503});}
}
