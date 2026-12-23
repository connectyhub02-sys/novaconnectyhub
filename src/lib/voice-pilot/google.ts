import { numbersBR } from "./identity";

type Person = {
  resourceName: string;
  names?: { displayName?: string }[];
  phoneNumbers?: { canonicalForm?: string; value?: string }[];
  emailAddresses?: { value?: string }[];
  metadata?: { deleted?: boolean };
};
export function previewContact(p: Person) {
  const raw =
    p.phoneNumbers?.[0]?.canonicalForm || p.phoneNumbers?.[0]?.value || "";
  const numbers = /^\s*\+(?!55)/.test(raw) ? [] : numbersBR(raw);
  return {
    id: p.resourceName,
    name: p.names?.[0]?.displayName?.trim().slice(0, 120) ?? "",
    phone: numbers[0] ?? "",
    email: p.emailAddresses?.[0]?.value?.trim().slice(0, 254) ?? "",
    selectable:
      !!numbers.length && !p.metadata?.deleted && p.phoneNumbers?.length === 1,
  };
}
async function read<T>(url: string, token: string) {
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok)
    throw Error(
      response.status === 401 || response.status === 403
        ? "authorization"
        : "google",
    );
  return (await response.json()) as T;
}
const fields = "names,emailAddresses,phoneNumbers,metadata";
export async function people(token: string, pageToken = "") {
  const q = new URLSearchParams({
    personFields: fields,
    pageSize: "30",
    sortOrder: "FIRST_NAME_ASCENDING",
  });
  if (pageToken) q.set("pageToken", pageToken);
  const data = await read<{ connections?: Person[]; nextPageToken?: string }>(
    "https://people.googleapis.com/v1/people/me/connections?" + q,
    token,
  );
  return {
    contacts: data.connections?.map(previewContact) ?? [],
    next: data.nextPageToken ?? "",
  };
}
export async function selectedContacts(token: string, ids: string[]) {
  if (
    !ids.length ||
    ids.length > 30 ||
    ids.some((x) => !/^people\/[a-zA-Z0-9_-]+$/.test(x))
  )
    throw Error("selection");
  const q = new URLSearchParams({ personFields: fields });
  for (const id of new Set(ids)) q.append("resourceNames", id);
  const data = await read<{ responses?: { person?: Person }[] }>(
    "https://people.googleapis.com/v1/people:batchGet?" + q,
    token,
  );
  return (data.responses ?? []).flatMap((x) =>
    x.person && ids.includes(x.person.resourceName)
      ? [previewContact(x.person)]
      : [],
  );
}

type FileRef = {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  trashed?: boolean;
};
export async function drive(token: string, id?: string, pageToken = "") {
  const fields = "id,name,mimeType,webViewLink,trashed";
  const url = "https://www.googleapis.com/drive/v3/files";
  if (id) {
    if (!/^[a-zA-Z0-9_-]{8,180}$/.test(id)) throw Error("selection");
    const file = await read<FileRef>(
      url + "/" + id + "?supportsAllDrives=true&fields=" + fields,
      token,
    );
    if (
      file.trashed ||
      file.mimeType === "application/vnd.google-apps.folder" ||
      file.id !== id
    )
      throw Error("unavailable");
    return { files: [file], next: "" };
  }
  const q = new URLSearchParams({
    q: "trashed=false and mimeType!='application/vnd.google-apps.folder'",
    fields: "nextPageToken,files(" + fields + ")",
    pageSize: "20",
    orderBy: "modifiedTime desc",
  });
  if (pageToken) q.set("pageToken", pageToken);
  const data = await read<{ files?: FileRef[]; nextPageToken?: string }>(
    url + "?" + q,
    token,
  );
  return { files: data.files ?? [], next: data.nextPageToken ?? "" };
}

type Conference = { name: string; startTime: string; endTime?: string };
type Participant = {
  name: string;
  signedinUser?: { displayName?: string };
  anonymousUser?: { displayName?: string };
  earliestStartTime?: string;
  latestEndTime?: string;
};
type Artifact = {
  name: string;
  state: string;
  driveDestination?: { exportUri?: string };
  docsDestination?: { exportUri?: string };
};
type Session = { startTime: string; endTime?: string };
export function attendedSeconds(sessions: Session[]) {
  const intervals = sessions
    .map((s) => [Date.parse(s.startTime), Date.parse(s.endTime ?? "")])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  let end = 0,
    total = 0;
  for (const [a, b] of intervals) {
    total += Math.max(0, b - Math.max(a, end));
    end = Math.max(b, end);
  }
  return Math.floor(total / 1000);
}
const meetBase = "https://meet.googleapis.com/v2/";
async function list<T>(
  token: string,
  path: string,
  key: string,
  params: Record<string, string> = {},
) {
  const results: T[] = [];
  for (let i = 0; i < 10; i++) {
    const data = await read<Record<string, T[]> & { nextPageToken?: string }>(
      meetBase +
        path +
        "?" +
        new URLSearchParams({ ...params, pageSize: "50" }),
      token,
    );
    results.push(...(data[key] ?? []));
    if (!data.nextPageToken) return results;
    params.pageToken = data.nextPageToken;
  }
  throw Error("limit");
}
export async function meeting(
  token: string,
  booking: { google_meet_url: string; starts_at: string; ends_at: string },
) {
  const code =
    /^https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})$/.exec(
      booking.google_meet_url,
    )?.[1];
  if (!code) throw Error("selection");
  const from = Date.parse(booking.starts_at) - 15 * 60000,
    to = Date.parse(booking.ends_at);
  const matches = (
    await list<Conference>(token, "conferenceRecords", "conferenceRecords", {
      filter: 'space.meeting_code = "' + code + '"',
    })
  ).filter(
    (x) =>
      Date.parse(x.startTime) >= from &&
      Date.parse(x.startTime) < to &&
      x.endTime,
  );
  if (matches.length !== 1) return { status: "review" as const };
  const record = matches[0];
  if (!/^conferenceRecords\/[\w-]+$/.test(record.name)) throw Error("google");
  const path = record.name + "/";
  const [participants, recordings, transcripts] = await Promise.all([
    list<Participant>(token, path + "participants", "participants"),
    list<Artifact>(token, path + "recordings", "recordings").catch(() => null),
    list<Artifact>(token, path + "transcripts", "transcripts").catch(
      () => null,
    ),
  ]);
  const rows = [];
  for (const p of participants.slice(0, 20)) {
    if (!p.name.startsWith(path + "participants/")) throw Error("google");
    const sessions = await list<Session>(
      token,
      p.name + "/participantSessions",
      "participantSessions",
    );
    rows.push({
      name: p.signedinUser?.displayName ?? "Convidado sem identificação",
      joined: p.earliestStartTime,
      left: p.latestEndTime,
      seconds: attendedSeconds(sessions),
    });
  }
  return {
    status: "found" as const,
    record,
    participants: rows,
    total: participants.length,
    recordings:
      recordings?.map((x) => x.driveDestination?.exportUri).filter(Boolean) ??
      null,
    transcripts:
      transcripts?.map((x) => x.docsDestination?.exportUri).filter(Boolean) ??
      null,
  };
}
