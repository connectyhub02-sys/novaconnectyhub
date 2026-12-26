import type { Metadata } from 'next';
import { PhoneUploadPage } from './phone-upload-page';

export const metadata: Metadata = { title: 'Enviar vídeo', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Page() { return <PhoneUploadPage/>; }
