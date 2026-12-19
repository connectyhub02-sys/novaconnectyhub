import { skillsFor, teamTier } from "./team";
import type { OfficeAvatar, OfficeSnapshot } from "./office";
import { operationTools } from "@/lib/admin/operation-model";

export type Space="admin"|"client";
export type Assignment={id:string;skill:string;version:string;brief:string;status:"prepared"|"reviewed"|"cancelled";created_at:string;origin:string};
export type TeamMember={id:string;name:string;sector:string;human:boolean;officeAvatar?:OfficeAvatar;state:string;working:boolean;idle?:boolean;
  /** What the role does and its formation for the company's business activity. */
  title?:string;formation?:{status:"empty"|"training"|"trained";version:number}};
export type OfficeView={
  organizationId:string;floor:number|null;observedAt:string;partial:boolean;members:TeamMember[];
  tasks:Assignment[]|null;plan:string|null;canManage:boolean;paused:string[];
  activity?:{id:string;label:string}|null;
  /** Shared memory of the team: what each agent did. */
  journal?:{id:string;roleId:string;kind:string;summary:string;createdAt:string}[];
};

export function availableSkills(plan:string|null,shell:Space) {
  return skillsFor(teamTier(plan)).filter(s=>s.id!=="coordination").map(s=>({
    ...s,href:shell==="admin"?operationTools[s.id]?.href:s.href
  })).filter(s=>s.href);
}

export function recommendSkill(text:string,plan:string|null,shell:Space){
  const input=text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const rules:[RegExp,string][]=[
    [/banner|criativ|imagem|carrossel|arte\b|foto/,"design"],
    [/google ads/,"google"],[/anuncio|trafego|campanha|meta ads/,"meta"],
    [/publica|postar|instagram|facebook/,"publish"],[/whatsapp|atendent|atendimento/,"support"],
    [/catalogo|produto/,"catalog"],[/pedido|venda/,"orders"],[/automac|fluxo/,"flows"],
    [/audio|voz/,"audio"],[/consulta|pesquis/,"tools"],[/seo|organica/,"seo"],[/relatorio|resultado/,"results"],
  ];
  const id=rules.find(([pattern])=>pattern.test(input))?.[1];
  return availableSkills(plan,shell).find(s=>s.id===id);
}

export function whatsappAttendant(a: OfficeSnapshot["attendants"][number]): TeamMember {
  return {
    id:a.id, name:a.name, sector:"support", human:true, officeAvatar:a.officeAvatar,
    working:a.running===true,
    // Not put to work yet (paused or without a channel): waits in the meeting room of the 3D office.
    idle:a.running!==true&&(a.status==="paused"||a.channel!=="connected"),
    state:a.running?"Em atendimento":a.status==="paused"?"Pausado":a.channel==="connected"?"Conectado":"Sem conexão confirmada",
  };
}

export function teamMembers(plan:string|null,attendants:TeamMember[],generating:boolean,started=true){
  const roles=skillsFor(teamTier(plan)).filter(s=>s.sector!=="support");
  return [...attendants,...roles.map(s=>{
    const working=generating && s.id===(roles.some(r=>r.id==="design")?"design":"publish");
    const idle=!working&&!started;
    return {id:s.id,sector:s.sector,human:false,name:s.specialist,title:s.title,working,idle,state:working?"Gerando imagem":idle?"Na sala de reuniões · ainda sem trabalho":"Sem atividade confirmada"};
  })];
}
