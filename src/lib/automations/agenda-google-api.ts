import "server-only";

const base = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
export const calendarScope = "https://www.googleapis.com/auth/calendar.events.owned";
export type GoogleBooking = {
  id:string; status:string; starts_at:string; ends_at:string; google_meet:boolean;
  google_invitee?:string|null;
};
type EventData = {
  status?:string; hangoutLink?:string; id?:string; transparency?:string;
  start?:{dateTime?:string;date?:string}; end?:{dateTime?:string;date?:string};
  extendedProperties?:{private?:{connectyBooking?:string}};
  conferenceData?:{createRequest?:{status?:{statusCode?:string}};entryPoints?:Array<{entryPointType:string;uri:string}>};
};
export class CalendarProblem extends Error {}
export const eventId = (id:string) => "ch"+id.replaceAll("-","").toLowerCase();

export async function googleRequest<T>(url:string,token:string,method="GET",body?:unknown,allowed:number[]=[]){
  const response = await fetch(url,{method,cache:"no-store",signal:AbortSignal.timeout(7000),
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    ...(body ? {body:JSON.stringify(body)} : {})});
  if(!response.ok && !allowed.includes(response.status)) {
    if(response.status===403){
      const info=await response.json().catch(()=>null);
      const reason=info?.error?.errors?.[0]?.reason;
      if(reason==="accessNotConfigured" || info?.error?.details?.[0]?.reason==="SERVICE_DISABLED")
        throw new CalendarProblem("api_disabled");
      if(["rateLimitExceeded","userRateLimitExceeded","quotaExceeded"].includes(reason))
        throw new CalendarProblem("google_unavailable");
      throw new CalendarProblem("permission");
    }
    throw new CalendarProblem(response.status===401?"authorization":"google_unavailable");
  }
  return {status:response.status,data:response.status===204 || !response.ok?null:await response.json() as T};
}

export async function listBusy(token:string,from:string,until:string,excludeBookingId?:string){
  const query=new URLSearchParams({singleEvents:"true",timeMin:from,timeMax:until,maxResults:"250",
    fields:"nextPageToken,items(id,status,transparency,start,end)"});
  const busy:EventData[]=[];
  for(let i=0;i<10;i++){
    const {data}=await googleRequest<{items?:EventData[];nextPageToken?:string}>(base+"?"+query,token);
    if(!data) throw new CalendarProblem("google_unavailable");
    for(const e of data.items??[]){
      if(e.status==="cancelled"||e.transparency==="transparent"||(excludeBookingId && e.id===eventId(excludeBookingId))) continue;
      busy.push(e);
    }
    if(!data.nextPageToken) return busy;
    query.set("pageToken",data.nextPageToken);
  }
  throw new CalendarProblem("google_unavailable");
}

export function overlapsGoogle(busy:EventData[],start:number,end:number,firstDay:string,lastDay:string) {
  return busy.some(e=>e.start?.date && e.end?.date
    ? e.start.date<=lastDay && e.end.date>firstDay
    : Date.parse(e.start?.dateTime??"")<end && Date.parse(e.end?.dateTime??"")>start);
}

function meetingUrl(event:EventData){
  const uri=event.conferenceData?.entryPoints?.find(p=>p.entryPointType==="video")?.uri ?? event.hangoutLink;
  if(uri && /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(uri)) return uri;
  if(event.conferenceData?.createRequest?.status?.statusCode==="failure") throw new CalendarProblem("meet_failed");
  throw new CalendarProblem("meet_pending");
}

// The booking UUID gives both a stable Google event id and a private ownership check.
// Never create a second conference after a timeout or reuse a room from another booking.
export async function syncGoogleEvent(token:string,b:GoogleBooking,serviceName:string,attempt:number){
  const id=eventId(b.id), url=base+"/"+id;
  const options="?conferenceDataVersion=1&sendUpdates="+(b.google_invitee?"all":"none");
  const existing=await googleRequest<EventData>(url,token,"GET",undefined,[404,410]);
  const current=existing.data;
  if(current && current.status!=="cancelled" && current.extendedProperties?.private?.connectyBooking!==b.id)
    throw new CalendarProblem("external_change");
  if(b.status==="cancelled"){
    if(current && current.status!=="cancelled") await googleRequest(url+options,token,"DELETE",undefined,[404,410]);
    return null;
  }
  if(current?.status==="cancelled"||existing.status===410) throw new CalendarProblem("external_change");
  const times={start:{dateTime:b.starts_at},end:{dateTime:b.ends_at}};
  const conferenceData={createRequest:{requestId:id+"v"+attempt,conferenceSolutionKey:{type:"hangoutsMeet"}}};
  let event=current;
  if(!current){
    const created=await googleRequest<EventData>(base+options,token,"POST",{
      id,summary:serviceName.slice(0,160),...times,visibility:"private",guestsCanInviteOthers:false,
      guestsCanSeeOtherGuests:false,extendedProperties:{private:{connectyBooking:b.id}},
      ...(b.google_invitee?{attendees:[{email:b.google_invitee}]}:{}),
      ...(b.google_meet?{conferenceData}:{}),
    },[409]);
    if(created.status===409) throw new CalendarProblem("event_pending");
    event=created.data;
  } else {
    const moved=Date.parse(current.start?.dateTime??"")!==Date.parse(b.starts_at)||Date.parse(current.end?.dateTime??"")!==Date.parse(b.ends_at);
    const failed=b.google_meet && current.conferenceData?.createRequest?.status?.statusCode==="failure";
    if(moved||failed) event=(await googleRequest<EventData>(url+options,token,"PATCH",{...times,...(failed?{conferenceData}:{})})).data;
  }
  if(!event) throw new CalendarProblem("google_unavailable");
  return b.google_meet?meetingUrl(event):null;
}
