import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright";
const code = await build({
  entryPoints: ["scripts/voice-pilot/worker.ts"],
  bundle: true,
  write: false,
  platform: "browser",
  format: "esm",
  plugins: [
    {
      name: "local-call",
      setup(b) {
        b.onResolve({ filter: /^@orkesio-labs\/sdk-calls$/ }, () => ({
          path: "sdk",
          namespace: "test",
        }));
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents: `
 const events={};
 export const connectCalls=async()=>({
   status:"connected",unlockAudio(){},disconnect(){},
   on(k,fn){events[k]=fn;},
   async call(phone,opts){if(!window.dialAllowed)throw Error("no dial allowed");window.dials.push({phone,...opts});return {direction:"out",state:"ringing",hangup(){this.state="ended";events.ended(this,"ended")}}}
 });
 export const videoSupported=()=>false;
 window.offer=async(phone,video=false)=>{
 const call={id:"abc",phone,from:"test@lid",video,state:"ringing",direction:"in",
 async answer(opts){
   window.answers.push({phone,...opts});this.state="active";
   this.remoteStream=new AudioContext().createMediaStreamDestination().stream;
   events.answered(this);
 },
 setSource(s){window.source=s}, listen(){},
 hangup(){window.stopped=true;this.state="ended";events.ended(this,"ended")}};
 events.incoming(call);
 };
 `,
        }));
      },
    },
  ],
});
const browser = await chromium.launch({
  args: ["--autoplay-policy=no-user-gesture-required"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(6500);
  await p.route("**/*", (r) =>
    r.fulfill(
      r.request().url().endsWith("worker.js")
        ? { contentType: "text/javascript", body: code.outputFiles[0].text }
        : {
            contentType: "text/html",
            body: '<!doctype html><script type="module" src="/worker.js"></script>',
          },
    ),
  );
  await p.goto("http://localhost:32561/");
  await p.evaluate(() => {
    window.answers = [];
    window.received = [];
    window.control = { stop: false, muted: false };
    window.report = async () => {};
    window.callLine = async (who, text) => { (window.said ??= []).push([who, text]); };
    window.claimIncoming = async (phone, id, from) => {
      window.received.push(phone);
      return phone === "authorized" && id === "abc" && from === "test@lid"
        ? "wss://local.invalid"
        : null;
    };
    window.receiverPulse = async (status) => {
      window.statusNow = status;
      return window.control;
    };
    window.inCall = async (live) => (window.live = live);
    window.WebSocket = class {
      static OPEN = 1;
      readyState = 1;
      bufferedAmount = 0;
      constructor() {
        queueMicrotask(() => this.onopen());
      }
      send(data) {
        if (JSON.parse(data).type !== "conversation_initiation_client_data")
          return;
        for (const obj of [
          {
            type: "conversation_initiation_metadata",
            conversation_initiation_metadata_event: {
              agent_output_audio_format: "pcm_16000",
              user_input_audio_format: "pcm_16000",
            },
          },
          {
            type: "audio",
            audio_event: { audio_base_64: btoa("00".repeat(640)) },
          },
          { type: "user_transcript" },
        ])
          this.onmessage({ data: JSON.stringify(obj) });
      }
      close() {}
    };
    window.done = window.runPilot("receiver", "", 20);
  });
  await p.waitForFunction(() => window.statusNow === "ready");
  await p.evaluate(() => window.offer("other"));
  await p.evaluate(() => window.offer("authorized", true));
  assert.equal(await p.evaluate(() => window.answers.length), 0);
  await p.evaluate(() => window.offer("authorized"));
  await p.waitForFunction(() => window.live);
  await p.evaluate(() => window.offer("second"));
  assert.deepEqual(await p.evaluate(() => window.answers), [
    { phone: "authorized", microphone: false, camera: false },
  ]);
  await p.evaluate(() => {
    window.control.muted = true;
  });
  await p.waitForFunction(() => !window.source.getAudioTracks()[0].enabled);
  await p.evaluate(() => {
    window.control.muted = false;
  });
  await p.waitForFunction(() => window.source.getAudioTracks()[0].enabled);
  await p.evaluate(() => {
    window.control.stop = true;
  });
  const result = await p.evaluate(() => window.done);
  assert.equal(result.ok, true);
  assert.equal(result.turns, 1);
  assert.equal(await p.evaluate(() => window.stopped && !window.live), true);
  await p.evaluate(()=>{
    window.control={stop:false,muted:false,dial:true};window.dials=[];window.dialAllowed=true;
    window.claimOutgoing=async()=>null;
    window.done=window.runPilot("receiver","",30);
  });
  await p.evaluate(()=>window.done);
  assert.equal(await p.evaluate(()=>window.dials.length),0);
  await p.evaluate(()=>{
    window.claimOutgoing=async()=>({url:"wss://local.invalid",phone:"confirmed",seconds:30,warn:5});
    window.done=window.runPilot("receiver","",30);
  });
  await p.waitForFunction(()=>window.dials.length===1);
  await p.evaluate(()=>{window.control.stop=true});
  await p.evaluate(()=>window.done);
  assert.deepEqual(await p.evaluate(()=>window.dials),[{phone:"confirmed",microphone:false}]);
  // Despedida: o agente encerra a voz e a ligação cai sozinha, só depois de a última frase tocar.
  await p.evaluate(()=>{
    window.control={stop:false,muted:false};window.live=false;window.answers=[];window.sentStart=[];
    window.claimIncoming=async()=>({url:"wss://local.invalid",seconds:60,warn:5,variables:{saudacao:"Oi, Magno! Tudo bem?",roteiro:"x"}});
    window.WebSocket=class{static OPEN=1;readyState=1;bufferedAmount=0;constructor(){window.voice=this;queueMicrotask(()=>this.onopen())}
      send(d){const m=JSON.parse(d);if(m.type!=="conversation_initiation_client_data")return;window.sentStart.push(m);
        for(const o of [{type:"conversation_initiation_metadata",conversation_initiation_metadata_event:{agent_output_audio_format:"pcm_16000",user_input_audio_format:"pcm_16000"}},
          {type:"audio",audio_event:{audio_base_64:btoa("0".repeat(64000))}}])this.onmessage({data:JSON.stringify(o)})}
      close(){}};
    window.done=window.runPilot("receiver","",60);
  });
  await p.waitForFunction(()=>window.statusNow==="ready");
  await p.evaluate(()=>window.offer("authorized"));
  await p.waitForFunction(()=>window.live);
  const goodbye=await p.evaluate(async()=>{const t=performance.now();window.voice.onclose();const r=await window.done;return {ms:performance.now()-t,r,vars:window.sentStart[0].dynamic_variables}});
  assert.equal(goodbye.vars.saudacao,"Oi, Magno! Tudo bem?");
  assert.equal(goodbye.r.reason,"voz encerrada");
  assert.ok(goodbye.ms>2000&&goodbye.ms<4500,"desligou em "+goodbye.ms);
  console.log("Despedida: a última frase de 2 s tocou inteira e a ligação caiu em "+(goodbye.ms/1000).toFixed(1)+" s.");
  // Fim do tempo: contexto, depois o pedido (só se ele ainda não avisou) e a despedida, sempre antes do corte.
  for (const already of [false, true]) {
    await p.evaluate((already)=>{
      window.control={stop:false,muted:false};window.live=false;window.answers=[];window.steps=[];window.said=[];const t0=performance.now();
      window.claimIncoming=async()=>({url:"wss://local.invalid",seconds:62,warn:31});
      const real=window.setTimeout;window.realTimeout??=real;
      window.setTimeout=(f,ms,...a)=>window.realTimeout(f,ms>9000?ms/20:ms,...a);
      window.WebSocket=class{static OPEN=1;readyState=1;bufferedAmount=0;constructor(){queueMicrotask(()=>this.onopen())}
        send(d){const m=JSON.parse(d);
          if(m.type==="conversation_initiation_client_data"){for(const o of [{type:"conversation_initiation_metadata",conversation_initiation_metadata_event:{agent_output_audio_format:"pcm_16000",user_input_audio_format:"pcm_16000"}},{type:"user_transcript",user_transcription_event:{user_transcript:"Oi"}}])this.onmessage({data:JSON.stringify(o)});return}
          if(!m.text)return;window.steps.push([m.type,performance.now()-t0,m.text]);
          if(already&&m.type==="contextual_update")this.onmessage({data:JSON.stringify({type:"agent_response",agent_response_event:{agent_response:"Vou precisar desligar, tenho outra ligação."}})})}
        close(){}};
      window.done=window.runPilot("receiver","",62);
    }, already);
    await p.waitForFunction(()=>window.statusNow==="ready");
    await p.evaluate(()=>window.offer("authorized"));
    const end=await p.evaluate(()=>window.done), steps=await p.evaluate(()=>window.steps), said=await p.evaluate(()=>window.said);
    assert.equal(end.reason,"tempo");
    assert.deepEqual(steps.map((s)=>s[0]),already?["contextual_update","user_message"]:["contextual_update","user_message","user_message"]);
    assert.match(steps.at(-1)[2],/end_call/);
    assert.deepEqual(said[0],["contact","Oi"]);
    assert.equal(said.length,already?2:1);
    await p.evaluate(()=>{window.setTimeout=window.realTimeout});
  }
  console.log("Fim do tempo: aviso, pedido e despedida na ordem, antes do corte.");
  console.log("Sem recibo não há discagem. Uma autorização gerou uma tentativa simulada.");
  console.log(
    "Recepção simulada OK, outro contato e vídeo ignorados, voz, pausa, retomada e desligamento OK.",
  );
} finally {
  await browser.close();
}
