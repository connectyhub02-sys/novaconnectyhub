export type TemplateAction = {type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER"; text: string; url?: string; phone_number?: string};
export type SurveyQuestion = {title: string; type: "choice" | "text"; required: boolean; options: string[]};
export type SurveyDraft = {title: string; button: string; questions: SurveyQuestion[]};
export type ListDraft = {button: string; title: string; footer: string; rows: Array<{title: string; description: string}>};
export const initialSurvey: SurveyDraft = {title:"Sua opinião",button:"Responder pesquisa",questions:[{title:"Como foi sua experiência?",type:"choice",required:true,options:["Ótima","Boa","Pode melhorar"]},{title:"Quer deixar um comentário?",type:"text",required:false,options:[]}]};
export const initialList: ListDraft = {button:"Ver opções",title:"",footer:"",rows:[{title:"Conhecer opções",description:""},{title:"Falar com atendente",description:""}]};
function text(value: unknown, label: string, max: number, optional=false) {
  if (typeof value !== "string" || (!optional && !value.trim()) || value.trim().length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) throw new Error(`${label}: ${optional ? "use" : "preencha com"} até ${max} caracteres.`);
  return value.trim();
}
const record = (value:unknown): Record<string,unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string,unknown> : {};
export function actionUrl(value:unknown) {
  const raw=text(value,"Link",2000);
  let url:URL;try {url=new URL(raw);} catch {throw new Error("Informe um link completo, começando com https://.");}
  if (url.protocol !== "https:" || url.username || url.password || /[{}\s]/.test(raw) || !url.hostname.includes(".") || /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname) || url.hostname.endsWith(".local") || url.hostname.includes(":")) throw new Error("Use um link público HTTPS, sem senhas ou variáveis.");
  return url.href;
}
export function templateActions(value: unknown, limit=3): TemplateAction[] {
  if (!Array.isArray(value) || value.length > limit) throw new Error(`Adicione até ${limit} botões.`);
  const actions=value.map(v => {
    const a=record(v), label=text(a.text,"Texto do botão",20);
    if (/[{}\r\n]/.test(label)) throw new Error("Botões não aceitam variáveis ou quebras de linha.");
    if (a.type === "QUICK_REPLY") return {type:a.type,text:label} as TemplateAction;
    if (a.type === "URL") return {type:a.type,text:label,url:actionUrl(a.url)} as TemplateAction;
    if (a.type === "PHONE_NUMBER") {
      const phone=String(a.phone_number ?? "").replace(/[+ ()-]/g,"");
      if (!/^[1-9]\d{7,14}$/.test(phone)) throw new Error("Telefone do botão: informe DDI, DDD e número.");
      return {type:a.type,text:label,phone_number:phone} as TemplateAction;
    }
    throw new Error("Escolha a ação do botão.");
  });
  if (new Set(actions.map(a=>a.text.toLowerCase())).size !== actions.length) throw new Error("Use textos diferentes nos botões.");
  if (actions.filter(a=>a.type === "URL").length > 2 || actions.filter(a=>a.type === "PHONE_NUMBER").length > 1) throw new Error("Use até dois links e um telefone.");
  // Meta requires quick replies and other actions in contiguous groups.
  return [...actions.filter(a=>a.type !== "QUICK_REPLY"),...actions.filter(a=>a.type === "QUICK_REPLY")];
}
export function surveyDraft(value:unknown):SurveyDraft {
  const s=record(value), title=text(s.title,"Título da pesquisa",30), button=text(s.button,"Botão da pesquisa",20);
  if (!Array.isArray(s.questions) || s.questions.length < 1 || s.questions.length > 5) throw new Error("Adicione de 1 a 5 perguntas.");
  const questions=s.questions.map(value=>{
    const q=record(value), title=text(q.title,"Pergunta",80);
    if (!['choice','text'].includes(String(q.type))) throw new Error("Escolha o tipo da pergunta.");
    const options=q.type === 'choice' && Array.isArray(q.options) ? q.options.map(o=>text(o,"Opção",30)) : [];
    if (q.type === 'choice' && (options.length < 2 || options.length > 10 || new Set(options.map(o=>o.toLowerCase())).size !== options.length)) throw new Error("Cada pergunta de escolha precisa de 2 a 10 opções diferentes.");
    return {title,type:q.type as SurveyQuestion['type'],required:q.required !== false,options};
  });
  return {title,button,questions};
}
export function surveyFlow(survey:SurveyDraft) {
  const children=survey.questions.flatMap((q,i)=>[{type:"TextSubheading",text:q.title}, q.type === "choice"
    ? {type:"RadioButtonsGroup",name:`q_${i}`,label:"Escolha uma opção",required:q.required,"data-source":q.options.map((title,n)=>({id:`option_${n}`,title}))}
    : {type:"TextArea",name:`q_${i}`,label:"Sua resposta",required:q.required,"max-length":600}]);
  return {version:"7.3",screens:[{id:"SURVEY",title:survey.title,terminal:true,success:true,data:{},layout:{type:"SingleColumnLayout",children:[{type:"Form",name:"survey",children:[...children,{type:"Footer",label:"Enviar respostas","on-click-action":{name:"complete",payload:Object.fromEntries(survey.questions.map((_,i)=>[`q_${i}`,`\${form.q_${i}}`]))}}]}]}}]};
}
export function interactiveList(value:unknown, body:string) {
  const v=record(value), button=text(v.button,"Botão da lista",20), title=text(v.title ?? "","Título da lista",60,true), footer=text(v.footer ?? "","Rodapé da lista",60,true);
  if (!Array.isArray(v.rows) || v.rows.length < 1 || v.rows.length > 10) throw new Error("Adicione de 1 a 10 opções à lista.");
  const rows=v.rows.map((r,i)=>{const row=record(r);return {id:`option_${i}`,title:text(row.title,"Opção da lista",24),description:text(row.description ?? "","Descrição da opção",72,true)};});
  if(new Set(rows.map(r=>r.title.toLowerCase())).size !== rows.length) throw new Error("Use nomes diferentes nas opções da lista.");
  return {type:"list",body:{text:text(body,"Mensagem",1024)},...(title?{header:{type:"text",text:title}}:{}),...(footer?{footer:{text:footer}}:{}),action:{button,sections:[{rows}]}};
}
export function surveyAnswers(survey:SurveyDraft, value:unknown) {
  const data=record(value);
  return survey.questions.map((q,i)=>{
    const v=data[`q_${i}`];
    if ((v === undefined || v === null || v === "") && !q.required) return {question:q.title,answer:""};
    if (typeof v !== "string" || !v.trim() || v.length > 600) throw new Error("Resposta de pesquisa inválida.");
    if(q.type === "choice") {const index=q.options.findIndex((_,n)=>v === `option_${n}`);if(index < 0) throw new Error("Opção de pesquisa inválida.");return {question:q.title,answer:q.options[index]};}
    return {question:q.title,answer:v.trim()};
  });
}
