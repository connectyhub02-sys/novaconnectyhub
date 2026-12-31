import {GoogleToolPage} from "@/components/connectyhub-os/google-tool-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Reuniões realizadas | ConnectyHub" };
export default function Page() { return <GoogleToolPage tool="meet" admin={true}/>; }
