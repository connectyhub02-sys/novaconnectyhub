import {GoogleToolPage} from "@/components/connectyhub-os/google-tool-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Pós-reunião | ConnectyHub" };
export default function Page() { return <GoogleToolPage tool="meet" admin={false}/>; }
