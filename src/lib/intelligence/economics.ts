export function consultationEconomics(input:{credits:number;initialPriceBrl:number;providerCost:number|null;operationalCost:number|null;targetMargin:number;planPrice?:number;planCredits?:number;discount?:number}) {
  const effectiveCredits=input.credits*(1-(input.discount??0)/100);
  const revenue=effectiveCredits*(input.planPrice!=null&&input.planCredits?input.planPrice/input.planCredits:.01);
  const cost=input.providerCost==null||input.operationalCost==null?null:input.providerCost+input.operationalCost;
  const suggested=cost==null?input.initialPriceBrl:Math.max(input.initialPriceBrl,Math.ceil(cost/(1-input.targetMargin/100)*100)/100);
  return {revenue,cost,suggested,margin:cost==null||revenue<=0?null:(revenue-cost)/revenue*100,
    consultations:input.planCredits&&effectiveCredits>0?Math.floor(input.planCredits/effectiveCredits):null,
    fullBalanceCost:cost==null||!input.planCredits||effectiveCredits<=0?null:input.planCredits/effectiveCredits*cost};
}
