import {getApiBrasilPortfolio} from '@/lib/intelligence/apibrasil-store';
import {reviewedApiBrasilProduct} from '@/lib/intelligence/apibrasil-portfolio';
import {getConsultationCatalog} from '@/lib/intelligence/availability';
export const dynamic='force-dynamic';
export async function GET(){
 try{const [snapshot,catalog]=await Promise.all([getApiBrasilPortfolio(),getConsultationCatalog()]);
 return Response.json({observedAt:snapshot.observedAt,total:snapshot.products.length,products:snapshot.products.map(p=>{
  const reviewed=reviewedApiBrasilProduct(p.id),service=catalog.find(s=>s.code===reviewed?.code);
  return {id:p.id,name:p.name,category:p.category,description:p.description,billing:p.billing,serviceCode:service?.code??null,executable:service?.executable??false,status:service?.executable?'Disponível':service?'Em configuração':'No catálogo do fornecedor',credits:service?.executable?service.baseCredits:null};
 })},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Catálogo temporariamente indisponível.'},{status:503});}
}
