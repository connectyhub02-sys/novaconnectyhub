import {GoogleToolPage} from "@/components/connectyhub-os/google-tool-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Google Drive | ConnectyHub" };
export default function Page() { return <GoogleToolPage tool="drive" admin={false}/>; }
