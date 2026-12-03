import BillingCheckoutPage from '@/components/connectyhub-os/billing-checkout-page';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{subscriptionId:string}>}){return <BillingCheckoutPage params={params} videoServiceCheckout/>;}
