import {isVoiceService} from "@/lib/voice-pilot/brief";
import {defaults,policyFor,policySchema,sessionCap} from "@/lib/voice-pilot/policy";
import {liveCalls} from "@/lib/voice-pilot/live";
import {removeRecording} from "@/lib/voice-pilot/recordings";
import {receiverView} from "@/lib/voice-pilot/receiver-view";
import { NextResponse } from "next/server";
import { z } from "zod";
import { readVoiceControl } from "@/lib/voice-pilot/line-control";
import { rehearsal, command } from "@/lib/voice-pilot/rehearsal";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { managesVoice, pilotScope, type Scope } from "@/lib/voice-pilot/access";
import { connectGoogle, pilotGoogleToken } from "@/lib/voice-pilot/google-auth";
import {
  drive,
  meeting,
  people,
  selectedContacts,
} from "@/lib/voice-pilot/google";
import { numbersBR } from "@/lib/voice-pilot/identity";
import { loadOrkesioInbox, callOrkesio } from "@/lib/orkesio/client";
import { recentCallFromMessage } from "@orkesio-labs/sdk-calls";

export const dynamic = "force-dynamic";
const response = (value: unknown, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
const renewal={calls:10,hours:72};
const firstPolicy={...defaults,incoming:10,callback:10,commercial:10};
const requestSchema = z
  .object({
    action: z.enum([
      "status",
      "receiver",
      "live",
      "prospects",
      "connections",
      "connect",
      "disconnect",
      "contacts",
      "import",
      "files",
      "linked",
      "attach",
      "meet",
      "review",
      "calls",
      "recording",
      "recording-delete",
      "picker",
      "leads",
      "order",
      "order-status",
    ]),
    line: z.string().uuid().optional(),
    policy:policySchema.optional(),details:z.boolean().optional(),
    control:z.enum(["enabled","receive","outbound","callbacks","muted","record","hangup","renew"]).optional(),
    value:z.boolean().optional(),revision:z.string().max(48).optional(),session:z.string().uuid().optional(),
    product: z.enum(["contacts", "drive", "meet"]).optional(),
    page: z.string().max(2048).optional(),
    ids: z.array(z.string().max(110)).max(30).optional(),
    file: z.string().max(160).optional(),
    lead: z.string().uuid().optional(),
    call: z.string().uuid().optional(),
    booking: z.string().uuid().optional(),
    search: z.string().trim().max(60).optional(),
    phone: z.string().trim().min(10).max(24).optional(),
    name: z.string().trim().min(2).max(80).optional(),
    guidance: z.string().trim().min(10).max(1500).optional(),
    note: z.string().trim().max(1600).optional(),
    presence: z.enum(["unknown", "confirmed", "absent"]).optional(),
    account: z.string().max(254).optional(),
  })
  .strict();
async function execute(
  { db, org, user, ...rest }: Scope,
  p: z.infer<typeof requestSchema>,
) {
  const scope = { db, org, user, ...rest };
  if(p.action==="prospects"){
    if(!rest.profile.isPlatformAdmin)throw Error("authorization");
    const {prospects}=await import("@/lib/voice-pilot/prospects");
    return {phones:await prospects(db,org)}
  }
  // Ligação com recado: só a sede, pelo número da própria ConnectyHub.
  if(p.action==="order"||p.action==="order-status"){
    if(!rest.profile.isPlatformAdmin)throw Error("role");
    const {orderGuidedCall,guidedCallStatus}=await import("@/lib/voice-pilot/guided-call");
    if(p.action==="order-status"){if(!p.call)throw Error("selection");return guidedCallStatus(db,org,p.call)}
    if(!p.guidance||(!p.lead&&!p.phone))throw Error("order");
    return orderGuidedCall(db,{org,user,line:p.line,lead:p.lead,phone:p.phone,name:p.name,guidance:p.guidance})
  }
  if (p.action==="receiver"){
    if(!p.line)throw Error("line");
    const admin=rest.profile.isPlatformAdmin;
    // Ligações gastam créditos: só quem administra a empresa muda as opções.
    if(!admin&&(p.control||p.policy)){
      if(!(await managesVoice(scope)))throw Error("role");
    }
    let current=await readVoiceControl(db,org,p.line);
    if(!current&&!admin){
      // Primeira visita da empresa: a linha e todas as opções nascem desligadas, sem número de teste, e só o cliente liga.
      const own=await db.from("whatsapp_instances").select("id").match({id:p.line,organization_id:org,status:"connected"}).maybeSingle();
      if(!own.data)throw Error("line");
      const made=await db.from("voice_line_controls").upsert({line_id:p.line,organization_id:org,enabled:false,receive:false,outbound:false,callbacks:false,authorized_phone:null,remaining:0,
        policy:firstPolicy,max_seconds:sessionCap(firstPolicy),expires_at:new Date().toISOString()},{onConflict:"line_id",ignoreDuplicates:true});
      if(made.error)throw Error("storage");
      current=await readVoiceControl(db,org,p.line);
    }
    if(!current)return {receiver:null};
    const view=(c:typeof current)=>receiverView(db,org,p.line!,c);
    const key={organization_id:org,line_id:p.line};
    if(p.policy){
      if(p.control||current.changed_at!==p.revision||current.session_id)throw Error("conflict");
      if(p.policy.voice)throw Error("selection");
      const r=await db.from("voice_line_controls").update({policy:p.policy,max_seconds:sessionCap(p.policy),changed_at:new Date().toISOString()}).match({...key,changed_at:p.revision}).is("session_id",null).select("line_id").single();
      if(!r.data)throw Error("conflict");
      const next=await readVoiceControl(db,org,p.line);
      return {receiver:next?await view(next):null}
    }
    if(!p.control&&!p.details)return {receiver:await view(current)};
    if(!p.control){
      const [events,queue]=await Promise.all([
        db.from("voice_sdr_events").select("id,created_at,result,kind,seconds,reserved").match(key).order("created_at",{ascending:false}).limit(15),
        db.from("customer_agenda_bookings").select("id,starts_at,service:customer_agenda_resources!inner(service_name),lead:leads!inner(phone_number),chat:conversations!inner(whatsapp_instance_id)").match({organization_id:org,status:"booked",...(current.authorized_phone?{"lead.phone_number":current.authorized_phone}:{}),"chat.whatsapp_instance_id":p.line}).gt("ends_at",new Date().toISOString()).order("starts_at").limit(20)
      ]);
      return {receiver:await view(current),events:events.data,queue:queue.data?.flatMap((b)=>{const name=(Array.isArray(b.service)?b.service[0]:b.service)?.service_name;return isVoiceService(name)?[{id:b.id,starts_at:b.starts_at,name}]:[]})??null}
    }
    if(current.changed_at!==p.revision||typeof p.value!=="boolean")throw Error("conflict");
    const end=p.control==="hangup";
    if(end&&(!current.session_id||current.session_id!==p.session))throw Error("conflict");
    const renew=p.control==="renew";
    if(renew&&(current.session_id||!current.authorized_phone))throw Error("conflict");
    // Renovar repõe um lote pequeno. O gasto do dia continua limitado pelos minutos diários.
    const patch=end?{stop_session:current.session_id}:renew?{remaining:renewal.calls,max_seconds:sessionCap(policyFor(current.policy)),expires_at:new Date(Date.now()+renewal.hours*3600000).toISOString()}:{[p.control]:p.value};
    const where={organization_id:org,line_id:p.line,changed_at:current.changed_at,...(end?{session_id:p.session}:{})};
    const save=await db.from("voice_line_controls").update({...patch,changed_at:new Date().toISOString()}).match(where).select("line_id").single();
    if(save.error)throw Error("conflict");
    const next=await readVoiceControl(db,org,p.line);
    return {receiver:next?await view(next):null};
  }
  if (p.action === "live") return { live: await liveCalls(db, org, await managesVoice(scope)) };
  const links = () => db.from("pilot_google_links");
  const owner = { organization_id: org, user_id: user };
  if (p.action === "status" || p.action === "connections") {
    const connections = await links()
      .select("product,account,linked_at")
      .match(owner);
    if (connections.error) throw Error("storage");
    if (p.action === "connections") return { connections: connections.data };
    const { data, error } = await db
      .from("customer_agenda_bookings")
      .select("id,starts_at,ends_at,lead:leads(display_name)")
      .eq("organization_id", org)
      .not("google_meet_url", "is", null)
      .lte("ends_at", new Date().toISOString())
      .order("starts_at", { ascending: false })
      .limit(20);
    if (error) throw Error("storage");
    const lines = await db
      .from("whatsapp_instances")
      .select("id,phone_number,display_name")
      .eq("organization_id", org)
      .eq("status", "connected")
      .not("instance_token_encrypted", "is", null)
      .order("connected_at", { ascending: false })
      .limit(100);
    if (lines.error) throw Error("storage");
    return {
      connections: connections.data,
      pickerReady: Boolean(
        process.env.GOOGLE_PICKER_API_KEY &&
          process.env.GOOGLE_PICKER_PROJECT_NUMBER,
      ),
      bookings: data,
      lines: lines.data.map((l) => ({
        id: l.id,
        label:
          (l.display_name || "WhatsApp") +
          " · " +
          (l.phone_number?.slice(-4) || l.id.slice(-4)),
      })),
    };
  }
  if (p.action === "recording" || p.action === "recording-delete") {
    if (!p.call) throw Error("selection");
    if (!(await managesVoice(scope))) throw Error("role");
    const { data } = await db.from("voice_call_recordings").select("id,summary,transcript,created_at,expires_at")
      .match({ id: p.call, organization_id: org, status: "ready" }).maybeSingle();
    if (!data) throw Error("selection");
    if (p.action === "recording") return { recording: data };
    await removeRecording(db, data.id, "discarded");
    return { ok: true };
  }
  if (p.action === "calls") {
    if (!p.line) throw Error("line");
    const { data } = await db
      .from("whatsapp_instances")
      .select("id")
      .eq("organization_id", org)
      .eq("status", "connected")
      .eq("id", p.line)
      .single();
    if (!data) throw Error("line");
    const inbox = await loadOrkesioInbox(db, data.id, org);
    const items = await callOrkesio<{
      messages: Parameters<typeof recentCallFromMessage>[0][];
    }>(inbox, { path: "/messages", query: { category: "call", limit: 30 } });
    // A operadora nem sempre informa a duração. O motor registra o início e o tempo das ligações que ele atendeu.
    const measured = await db.from("voice_sdr_events").select("id,kind,seconds,created_at")
      .match({ organization_id: org, line_id: data.id }).gt("seconds", 0).order("created_at", { ascending: false }).limit(60);
    const engineCall = (at: Date | null, inbound: boolean) => at
      ? measured.data?.find((e) => (e.kind === "incoming") === inbound && Math.abs(Date.parse(e.created_at) - at.getTime()) < 60000)
      : undefined;
    const ids = (measured.data ?? []).map((e) => e.id).filter(Boolean);
    const recordings = ids.length && await managesVoice(scope)
      ? (await db.from("voice_call_recordings").select("id,status").eq("organization_id", org).in("id", ids)).data ?? [] : [];
    return {
      calls: items.messages.flatMap((m) => {
        const r = recentCallFromMessage(m);
        if (!r || r.group) return [];
        return [
          {
            id: r.id,
            result: r.result,
            at: r.at,
            video: r.video,
            inbound: r.direction === "in",
            // The SDK supplies zero even if a final event contains no duration.
            seconds:
              m &&
              typeof m === "object" &&
              "duration_seconds" in m &&
              typeof m.duration_seconds === "number" &&
              m.duration_seconds >= 0
                ? r.durationSeconds
                : engineCall(r.at, r.direction === "in")?.seconds ?? null,
            recording: recordings.find((x) => x.id === engineCall(r.at, r.direction === "in")?.id) ?? null,
            ending: r.phone?.slice(-4),
          },
        ];
      }),
    };
  }
  if (p.action === "leads") {
    if(p.lead){
      const found=await db.from("leads").select("id,display_name").eq("organization_id",org).eq("id",p.lead).single();
      if(!found.data)throw Error("selection");
      return {leads:[found.data]};
    }
    if (!p.search || p.search.length < 2) throw Error("selection");
    const leads = await db
      .from("leads")
      .select("id,display_name")
      .eq("organization_id", org)
      .ilike("display_name", "%" + p.search.replace(/[\\%_]/g, "") + "%")
      .limit(15);
    if (leads.error) throw Error("storage");
    return { leads: leads.data };
  }
  if (p.product === "meet" && p.action === "connect" && !rest.profile.isPlatformAdmin) throw Error("role");
  if (p.product && p.action === "connect")
    return connectGoogle(scope, p.product);
  if (p.product && p.action === "disconnect") {
    const r = await links()
      .delete()
      .match({ ...owner, product: p.product, ...(p.account ? {account:p.account} : {}) });
    if (r.error) throw Error("storage");
    return { ok: true };
  }
  const product =
    p.action === "contacts" || p.action === "import"
      ? "contacts"
      : p.action === "meet" || p.action === "review"
        ? "meet"
        : "drive";
  const { token, account } = await pilotGoogleToken(scope, product);
  if (p.account !== account) throw Error("authorization");
  if (p.action === "contacts") return people(token, p.page);
  if (p.action === "import" && p.ids?.length) {
    const rows = await selectedContacts(token, p.ids);
    const result = {
      created: 0,
      review: p.ids.length - rows.length,
      refreshed: 0,
    };
    for (const row of rows) {
      if (!row.selectable) {
        result.review++;
        continue;
      }
      const { data, error } = await db.rpc("pilot_contact", {
        p_org: org,
        p_user: user,
        p_account: account,
        p_person: row.id,
        p_name: row.name || "Contato Google",
        p_phone: row.phone,
        p_aliases: numbersBR(row.phone).flatMap((n) => [n, n.slice(2)]),
        p_email: row.email,
      });
      if (error) throw Error("storage");
      result[data as keyof typeof result]++;
    }
    return result;
  }
  if (p.action === "files") return drive(token, undefined, p.page);
  if (p.action === "linked" && p.lead) {
    const { data, error } = await db
      .from("pilot_lead_links")
      .select("external_id,details")
      .match({ ...owner, account, product, lead_id: p.lead })
      .order("updated_at", { ascending: false })
      .limit(20);
    if (error) throw Error("storage");
    return {
      files: data
        .filter((f) => /^[a-zA-Z0-9_-]{8,180}$/.test(f.external_id))
        .map((f) => ({ name: f.details.name, id: f.external_id })),
    };
  }
  if (p.action === "picker") {
    if (
      !process.env.GOOGLE_PICKER_API_KEY ||
      !process.env.GOOGLE_PICKER_PROJECT_NUMBER
    )
      throw Error("picker");
    // Picker receives only an isolated, short-lived drive.file access token.
    return {
      picker: {
        token,
        key: process.env.GOOGLE_PICKER_API_KEY,
        appId: process.env.GOOGLE_PICKER_PROJECT_NUMBER,
      },
    };
  }
  if (p.action === "attach" && p.file && p.lead) {
    const lead = await db
      .from("leads")
      .select("id")
      .eq("id", p.lead)
      .eq("organization_id", org)
      .single();
    if (!lead.data) throw Error("selection");
    const [file] = (await drive(token, p.file)).files;
    const save = await db.from("pilot_lead_links").upsert({
      ...owner,
      account,
      product,
      external_id: file.id,
      lead_id: lead.data.id,
      details: { name: file.name, mime: file.mimeType },
      updated_at: new Date().toISOString(),
    });
    if (save.error) throw Error("storage");
    return { attached: file.name };
  }
  if (product === "meet" && p.booking) {
    const { data } = await db
      .from("customer_agenda_bookings")
      .select("id,lead_id,starts_at,ends_at,google_meet_url")
      .eq("organization_id", org)
      .eq("id", p.booking)
      .lte("ends_at", new Date().toISOString())
      .single();
    if (!data?.google_meet_url) throw Error("selection");
    if (p.action === "meet") {
      const saved = data.lead_id
        ? await db
            .from("pilot_lead_links")
            .select("details")
            .match({
              ...owner,
              account,
              product,
              external_id: data.id,
              lead_id: data.lead_id,
            })
            .maybeSingle()
        : null;
      if (saved?.error) throw Error("storage");
      return {
        record: await meeting(token, data),
        saved: saved?.data?.details ?? null,
        canReview: !!data.lead_id,
      };
    }
    if (!p.presence || !data.lead_id) throw Error("selection");
    const review = await db.from("pilot_lead_links").upsert({
      ...owner,
      account,
      product,
      external_id: data.id,
      lead_id: data.lead_id,
      details: { presence: p.presence, note: p.note ?? "" },
      updated_at: new Date().toISOString(),
    });
    if (review.error) throw Error("storage");
    return { ok: true };
  }
  throw Error("selection");
}
export async function POST(request: Request) {
  const scope = await pilotScope();
  if (!scope) return response({}, 404);
  if (
    request.headers.get("origin") !== new URL(getAppBaseUrl()).origin ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return response({}, 403);
  if (request.headers.get("x-company") !== scope.org)
    return response(
      { error: "A empresa selecionada mudou. Recarregue a página." },
      409,
    );
  const data = await request.json().catch(() => null);
  if (data?.action === "rehearsal") {
    const c = command.safeParse(data.command);
    if (!c.success) return response({ error: "Ação de ensaio inválida." }, 400);
    try {
      return response(await rehearsal(scope, c.data));
    } catch (e) {
      return response(
        {
          error:
            e instanceof Error && e.message === "conflict"
              ? "A fila mudou. Atualize para continuar."
              : "Confira a fila, o horário, a autorização e o orçamento simulado.",
        },
        409,
      );
    }
  }
  const body = requestSchema.safeParse(data);
  if (!body.success) return response({ error: "Confira os campos." }, 400);
  try {
    return response(await execute(scope, body.data));
  } catch (error) {
    if (error instanceof Error && error.name === "GuidedCallError") return response({ error: error.message }, 409);
    const messages: Record<string, string> = {
      order: "Informe para quem ligar e o que dizer.",
      conflict:"O estado da linha mudou. Atualize antes de tentar novamente.",
      authorization:
        "Confira a autorização da conta Google e reconecte se necessário.",
      role: "Só quem administra a empresa pode mudar as ligações por voz.",
      selection: "Confira a seleção e tente novamente.",
      storage:
        "Confira o banco de dados do piloto e atualize a tela antes de repetir.",
      line: "Confira se a linha selecionada ainda está conectada.",
      picker:
        "Configure a chave restrita e o número do projeto do Google Picker.",
    };
    return response(
      {
        error:
          messages[error instanceof Error ? error.message : ""] ??
          "Serviço indisponível. Confira o resultado antes de tentar novamente.",
      },
      409,
    );
  }
}
