import { phoneForms } from "./group-center-model";

const record = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

/** Channels never have a ready link: WhatsApp gives the path of the picture on its own server. */
export function channelPhotoUrl(metadata: unknown) {
  const thread = record(record(record(metadata).provider_payload).thread_metadata);
  for (const key of ["picture", "preview"]) {
    const picture = record(thread[key]), path = picture.direct_path;
    if (typeof path === "string" && /^\/[\w/.-]+\?[^\s]+$/.test(path)) return `https://pps.whatsapp.net${path}`;
  }
  return null;
}

/** Whether the connected number manages the group, from the list of who is in it. Null when it is not in the list. */
export function managesGroup(participants: unknown, phone: string | null) {
  if (!Array.isArray(participants) || !phone) return null;
  const mine = new Set(phoneForms(phone));
  const me = participants.map(record).find(person => [person.PhoneNumber, person.JID].some(id => typeof id === "string" && id.endsWith("@s.whatsapp.net") && phoneForms(id.split("@")[0]).some(form => mine.has(form))));
  return me ? me.IsAdmin === true || me.IsSuperAdmin === true : null;
}
