import { redirect } from "next/navigation";

// Old links: attendance read from Google Meet exists only in our own operation.
export default function Page() { redirect("/dashboard/agenda"); }
