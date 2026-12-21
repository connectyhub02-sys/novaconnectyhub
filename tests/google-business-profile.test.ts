import {beforeEach,afterEach,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
import {businessAccounts,businessLocations,businessReport,businessWrite,businessAvailable} from "@/lib/google/business-profile";
const calls=vi.fn(async (url:URL,init:RequestInit)=>{
  expect(url.protocol).toBe("https:");
  expect(init.redirect).toBe("error");
  if(url.pathname.endsWith("/accounts"))return Response.json({accounts:[{name:"accounts/10",accountName:"Sede"}]});
  if(url.pathname.endsWith("/locations"))return Response.json({locations:[{name:"locations/1",title:"Loja 1"}]});
  if(url.pathname.endsWith("/reviews"))return new Response("",{status:403});
  if(url.pathname.endsWith("/reviews/r1"))return Response.json({reviewId:"r1",reviewReply:{comment:"anterior"}});
  if(url.pathname.endsWith("TimeSeries"))return Response.json({timeSeries:{datedValues:[{date:{year:2026,month:11,day:3},value:"9"}]}});
  return Response.json({state:"PROCESSING"});
});
beforeEach(()=>{calls.mockClear();vi.stubGlobal("fetch",calls)});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()});
const post={action:"post",account:"accounts/10",location:"locations/1",confirm:true,message:"Olá!"};
it("mantém o piloto até aprovação do consentimento externo",()=>{
  vi.stubEnv("GOOGLE_BUSINESS_PROFILE_OAUTH_VERIFIED","false");expect(businessAvailable(false)).toBe(false);expect(businessAvailable(true)).toBe(true);
  vi.stubEnv("GOOGLE_BUSINESS_PROFILE_OAUTH_VERIFIED","true");expect(businessAvailable(false)).toBe(true);
});
it("consulta apenas as contas autorizadas e valida a associação com o local",async()=>{
  expect(await businessAccounts("token")).toHaveLength(1);
  await expect(businessLocations("token","accounts/99")).rejects.toMatchObject({status:403});
  for(const location of ["locations/2","locations/../1","https://example.org"])await expect(businessWrite("token",{...post,location})).rejects.toMatchObject({status:403});
  expect(calls.mock.calls.every(([,opts])=>opts.method==="GET")).toBe(true);
});
it("preserva métricas parciais e distingue avaliações indisponíveis de nenhuma avaliação",async()=>{
  const data=await businessReport("token","accounts/10","locations/1");
  expect(data.metrics).toHaveLength(7);expect(data.metrics[0]).toMatchObject({total:9,days:1});expect(data.reviews).toBeNull();expect(data.posts).toEqual([]);
  expect(calls.mock.calls.find(([u])=>u.hostname==="businessprofileperformance.googleapis.com")?.[0].searchParams.has("dailyRange.start_date.day")).toBe(true);
});
it("exige confirmação e impede substituir uma resposta alterada",async()=>{
  await expect(businessWrite("token",{...post,confirm:false})).rejects.toMatchObject({status:400});
  await expect(businessWrite("token",{...post,action:"reply",reviewId:"r1",previousReply:""})).rejects.toMatchObject({status:403});
  await expect(businessWrite("token",{...post,action:"reply",reviewId:"r1",previousReply:"anterior"})).resolves.toEqual({state:"REPLIED"});
  await expect(businessWrite("token",post)).resolves.toEqual({state:"PROCESSING"});
  expect(calls.mock.calls.filter(([,o])=>o.method!=="GET").map(([u,o])=>[u.pathname,o.method])).toEqual([["/v4/accounts/10/locations/1/reviews/r1/reply","PUT"],["/v4/accounts/10/locations/1/localPosts","POST"]]);
});
