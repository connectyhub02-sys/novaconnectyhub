import {expect,it} from "vitest";
import {actionUrl,initialList,initialSurvey,interactiveList,surveyAnswers,surveyDraft,surveyFlow,templateActions} from "../src/lib/meta/interaction-policy";
import {templateInput} from "../src/lib/meta/whatsapp-policy";
import {templateParameters,type OfficialTemplate} from "../src/lib/meta/whatsapp-workspace-policy";
import {mediaTemplatePayload,parseMediaTemplate} from "../src/lib/meta/template-media-policy";
it("validates, normalizes and groups actions within Meta limits",()=>{
 const actions=templateActions([{type:"QUICK_REPLY",text:"Sair da lista"},{type:"URL",text:"Conhecer",url:"https://example.com/imovel"},{type:"PHONE_NUMBER",text:"Ligar",phone_number:"+55 (47) 99999-1111"}]);
 expect(actions.map(a=>a.type)).toEqual(["URL","PHONE_NUMBER","QUICK_REPLY"]);expect(actions[1].phone_number).toBe("5547999991111");
 expect(templateInput({name:"modelo_links",text:"Olá",actions}).components.at(-1)?.buttons).toEqual(actions);
 expect(()=>templateActions([...actions,{type:"QUICK_REPLY",text:"Mais"}])).toThrow();
 expect(()=>templateActions([{type:"PHONE_NUMBER",text:"A",phone_number:"5547999991111"},{type:"PHONE_NUMBER",text:"B",phone_number:"5547999992222"}])).toThrow();
 expect(()=>templateActions([{type:"QUICK_REPLY",text:"A"},{type:"QUICK_REPLY",text:"a"}])).toThrow();
});
it.each(["javascript:alert(1)","http://example.com","https://user:secret@example.com","https://127.0.0.1","https://10.0.0.1","https://192.168.1.2","https://example.com/{{1}}"])("rejects invalid button destination %s",url=>expect(()=>actionUrl(url)).toThrow());
it("creates carousel cards with uniform actions and enforces two-button limit",()=>{
 const body={name:"carrossel_links",text:"Opções",format:"carousel",cards:[{assetId:"11111111-1111-4111-8111-111111111111",text:"A"},{assetId:"22222222-2222-4222-8222-222222222222",text:"B"}],cardActions:[{type:"URL",text:"Site",url:"https://example.com"},{type:"QUICK_REPLY",text:"Sair da lista"}]};
 const draft=parseMediaTemplate(body),payload=mediaTemplatePayload(draft,Object.fromEntries(draft.assetIds.map(id=>[id,"4:sample"])));
 expect(payload.components.at(-1)?.cards?.map(c=>c.components.at(-1)?.buttons)).toEqual([draft.cardActions,draft.cardActions]);
 expect(()=>parseMediaTemplate({...body,cardActions:[...body.cardActions,{type:"QUICK_REPLY",text:"Terceiro"}]})).toThrow();
});
it("builds native Flow questions with typed completion references and validates answers",()=>{
 const survey=surveyDraft(initialSurvey),flow=surveyFlow(survey);
 expect(flow.version).toBe("7.3");expect(JSON.stringify(flow)).toContain('${form.q_0}');expect(JSON.stringify(flow)).toContain('"name":"complete"');
 expect(surveyAnswers(survey,{q_0:"option_0",q_1:"Muito bom"})).toEqual([{question:survey.questions[0].title,answer:"Ótima"},{question:survey.questions[1].title,answer:"Muito bom"}]);
 expect(surveyAnswers(survey,{q_0:"option_1"})[1].answer).toBe("");
 expect(()=>surveyAnswers(survey,{q_0:"inventada"})).toThrow();expect(()=>surveyAnswers(survey,{})).toThrow();
 expect(()=>surveyDraft({...survey,questions:Array(6).fill(survey.questions[0])})).toThrow();
});
it("builds up to ten list choices with stable IDs and rejects ambiguous titles",()=>{
 const list=interactiveList(initialList,"Como podemos ajudar?");expect(list.action.sections[0].rows[1]).toMatchObject({id:"option_1",title:"Falar com atendente"});
 expect(()=>interactiveList({...initialList,rows:Array(11).fill(initialList.rows[0])},"Olá")).toThrow();
 expect(()=>interactiveList({...initialList,rows:[initialList.rows[0],initialList.rows[0]]},"Olá")).toThrow();
 expect(()=>interactiveList(initialList,"")).toThrow();
});
it("sends approved links and Flow tokens without requiring campaign users to refill URLs",()=>{
 const template:OfficialTemplate={id:"123",name:"pesquisa",language:"pt_BR",status:"APPROVED",category:"MARKETING",survey:initialSurvey,actionTargets:{"0":"https://example.com"},components:[{type:"BODY",text:"Olá"},{type:"BUTTONS",buttons:[{type:"URL",text:"Site",url:"https://connectyhub.com.br/w/{{1}}"},{type:"PHONE_NUMBER",text:"Ligar",phone_number:"+5547999991111"},{type:"FLOW",text:"Responder",flow_id:"123456"}]}]};
 const result=templateParameters(template,[],[],{flowToken:"request-uuid",urlTokens:{"0":"link-uuid"}});
 expect(result.components).toEqual([{type:"button",sub_type:"url",index:"0",parameters:[{type:"text",text:"link-uuid"}]},{type:"button",sub_type:"flow",index:"2",parameters:[{type:"action",action:{flow_token:"request-uuid"}}]}]);
 expect(()=>templateParameters({...template,interactionError:"Modelo alterado"},[])).toThrow("Modelo alterado");
 expect(()=>templateParameters({...template,actionTargets:{}},[])).toThrow();
});
