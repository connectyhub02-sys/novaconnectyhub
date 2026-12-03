import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, MessageCircle } from "lucide-react";
import { VideoServiceBuilder } from '@/components/connectyhub-os/video-service-builder';
import { createServiceClient } from '@/lib/supabase/service';
import { getCurrentWorkspace } from '@/lib/supabase/profile';
import { ConnectyLogo } from "@/components/brand/connecty-logo";
import { PublicSiteHeader } from "@/components/seo/public-site-header";
import { JsonLd } from "@/components/seo/json-ld";
import { buildCanonicalUrl } from "@/lib/seo/site";
import { videoContactPath, videoServicePath } from "@/lib/marketing/video-service";
import { VslPlayer } from "./video-players";
import { MotionShowcaseProvider, HeroVideoRail } from "./motion-showcase";
import {VideoPortfolio} from "./portfolio";
import styles from "./video-services.module.css";

const title = "Produção e edição de vídeos para sua marca | ConnectyHub";
const description = "Edição profissional e produção com IA para anúncios, Reels e apresentações. Cortes, motion graphics e som. Converse no WhatsApp e solicite uma proposta.";
export const metadata: Metadata = { title, description, alternates: { canonical: videoServicePath },
  openGraph: { title, description, url: videoServicePath, type: "website", locale: "pt_BR", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};
const faq = [
  ["Preciso ter os vídeos gravados?", "Gravação e captação não estão incluídas. Trabalhamos a partir das gravações que você envia. Se você precisa criar o conteúdo desde o começo, podemos planejar uma produção com IA, imagens de apoio, apresentação e narração conforme a proposta."],
  ["O que está incluído na edição?", "A edição profissional transforma as gravações que você envia em um vídeo de até 90 segundos, entregue em Full HD, em um formato escolhido. Inclui os recursos de edição apresentados nesta página, aplicados conforme a necessidade da narrativa: cortes, motion graphics, imagens de apoio, tratamento de áudio, cor e identidade visual. Materiais, direção e condições de ajustes são alinhados antes de começar."],
  ["O vídeo de 90 segundos será todo feito com avatar ou IA?", "Os 90 segundos se referem à duração do vídeo final, que pode combinar avatar, cenas de IA, imagens reais, B-rolls e edição profissional. A quantidade e a duração das cenas geradas por IA são definidas na proposta. Consulte os valores no configurador; mais cenas ou maior complexidade recebem orçamento específico."],
  ["Como funciona o avatar com minha imagem e voz?", "Planejamos as cenas, orientamos sobre as referências necessárias e utilizamos sua imagem e voz com sua autorização. O avatar aparece em cenas selecionadas, integrado a demonstrações, imagens de apoio e motion graphics, conforme a proposta aprovada."],
  ["Qual é o prazo de entrega?", "O prazo depende do escopo, da fila de produção e dos materiais enviados. A equipe combina o prazo de cada projeto antes de começar."],
  ["Posso escolher o estilo e enviar referências?", "Sim. Os exemplos ajudam a conversar sobre ritmo, linguagem visual e formato. Você também pode enviar suas referências. Definimos uma direção própria para sua marca e avaliamos o que cabe no escopo, nos materiais e no orçamento."],
  ["Vocês fazem vídeos verticais e horizontais?", "Sim. Podemos preparar vídeos para Reels, Shorts, anúncios, YouTube e páginas de apresentação. Formatos e versões adicionais são combinados na proposta."],
  ["Como funcionam os ajustes?", "Você recebe uma prévia para revisar. A quantidade de rodadas, o tipo de ajuste e as condições de aprovação ficam definidos na proposta, antes da produção."],
  ["Preciso assinar a plataforma ConnectyHub?", "Não. A produção e edição de vídeos é um serviço que você pode contratar diretamente com a ConnectyHub. Você cria sua conta, conclui o pagamento e acessa Meus vídeos para enviar os materiais e receber as entregas. A compra de vídeos é separada do plano do agente. O WhatsApp continua disponível para dúvidas."],
];

function Contact({ children = "Solicitar proposta", variant = "primary", style }: { children?: React.ReactNode; variant?: "primary" | "secondary"; style?: string }) {
  return <a className={variant === "primary" ? styles.primary : styles.secondary} href={`${videoContactPath}${style ? `?estilo=${style}` : ""}`} rel="nofollow"><MessageCircle size={18}/>{children}<ArrowRight size={17}/></a>;
}

export const dynamic = "force-dynamic";
export default async function VideoServicesPage() {
  const [settings,workspace]=await Promise.all([createServiceClient().from("video_service_settings").select("*").eq("id",true).single(),getCurrentWorkspace({allowRestricted:true})]);
  if(settings.error)throw Error("Não foi possível consultar a oferta de vídeos.");
  // Versioned public media; an environment override can select a future approved release.
  const mediaBase = (process.env.CONNECTYHUB_VIDEO_MEDIA_BASE_URL || "https://pub-9f5b2802265a4ee2b52bc4e080f3941e.r2.dev/marketing/video-services/vsl-v1-2990f8d5").replace(/\/$/, "");
  return <div className={styles.page}>
    <PublicSiteHeader active="video"/>
    <JsonLd id="connectyhub-video-services" data={{ "@context": "https://schema.org", "@type": "Service", name: "Produção e edição de vídeos ConnectyHub", description, serviceType: "Edição e produção audiovisual", url: buildCanonicalUrl(videoServicePath), provider: { "@type": "Organization", name: "ConnectyHub", url: buildCanonicalUrl("/") }, areaServed: "BR" }}/>
    <MotionShowcaseProvider>
    <main>
      <section className={styles.hero}>
        <div className={styles.heroGlow}/>
        <div className={styles.heroStage}>
        <div className={styles.heroCopy}>
          <p className={styles.badge}><span/> SUA MARCA MERECE DAR PLAY</p>
          <h1>Você cuida do negócio.<br/><em>A gente cuida do vídeo.</em></h1>
          <p className={styles.heroLead}>Transforme suas ideias e gravações em conteúdo que dá vontade de assistir. Edição profissional e produção com IA, do primeiro corte ao último detalhe.</p>
          <div className={styles.heroActions}><Link href="#valores" className={styles.primary}>Escolher meus vídeos <ArrowRight size={17}/></Link><Contact variant="secondary">Tirar dúvidas</Contact><a href="#estilos" className={styles.textAction}>Veja nossos trabalhos <ArrowDown size={16}/></a></div>
          <div className={styles.heroNotes}><span><Check size={14}/>Edição do seu material</span><span><Check size={14}/>Proposta para a sua rotina</span></div>
        </div>
        <HeroVideoRail/>
        </div>
        <div className={styles.commercialFacts}><div><strong>{Number(settings.data.edit_price).toLocaleString("pt-BR",{style:"currency",currency:"BRL",minimumFractionDigits:0})}</strong><span>edição de vídeos</span></div><div><strong>{Number(settings.data.clone_price).toLocaleString("pt-BR",{style:"currency",currency:"BRL",minimumFractionDigits:0})}+</strong><span>clone e IA, conforme escopo</span></div><div><strong>{settings.data.enabled?'Monte':'Proposta'}</strong><span>{settings.data.enabled?'seu pacote de vídeos':'valores em validação'}</span></div></div>
        <p className={styles.factNote}>Gravação não incluída. Escopo, formatos e duração de IA definidos na oferta.</p>
        <div className={styles.miniSteps}><span><b>01</b> Você traz a ideia</span><span><b>02</b> A gente produz</span><span><b>03</b> Sua marca dá play</span></div>
      </section>

      <section className={`${styles.section} ${styles.vslSection}`}>
        <div className={styles.centerHead}><p className={styles.kicker}>CONHEÇA A NOSSA PRODUÇÃO</p><h2>Da sua ideia ao vídeo.<br/><em>A gente cuida do caminho.</em></h2><p>Edição, criatividade e tecnologia a serviço da sua mensagem.</p></div>
        <div className={styles.vslWrap}><VslPlayer mediaBase={mediaBase}/><p className={styles.vslCaption}>Dê play. São 90 segundos para conhecer o que podemos criar juntos.</p></div>
      </section>

      <VideoPortfolio/>

      <section className={`${styles.section} ${styles.processSection}`} id="processo">
        <div className={styles.sectionHead}><div><p className={styles.kicker}>DO “TENHO UMA IDEIA” AO PLAY</p><h2>Do primeiro envio<br/><em>ao vídeo pronto.</em></h2></div><p>Escolha a produção, crie sua conta e acompanhe tudo no seu painel.</p></div>
        <ol className={styles.steps}>{[
          ["Contrate seus vídeos", "Monte o pacote, crie sua conta e conclua o pagamento. Seu painel abre após a confirmação."],
          ["Envie seu material", "Carregue as gravações, as informações do conteúdo ou imóvel e suas observações."],
          ["A gente produz", "Seu conteúdo ganha edição, elementos visuais e som conforme o escopo aprovado."],
          ["Receba e publique", "Revise a prévia e baixe o vídeo pronto. A publicação nas redes pode ser contratada separadamente."],
        ].map(([heading, copy], index) => <li key={heading}><span>0{index + 1}</span><h3>{heading}</h3><p>{copy}</p></li>)}</ol>
      </section>

      <section className={styles.section} id="valores">
        <div className={styles.centerHead}><p className={styles.kicker}>PRODUÇÃO QUE CABE NO SEU MOMENTO</p><h2>Seu próximo vídeo<br/><em>começa aqui.</em></h2><p>Do material que você já gravou a uma ideia criada do zero.</p></div>
        <div className={styles.commercialBuilder}><VideoServiceBuilder settings={settings.data} authenticated={Boolean(workspace)}/></div><p className={styles.sectionNote}>Quer publicar e agendar pelas ferramentas da ConnectyHub? Publicação separada por {Number(settings.data.publishing_price).toLocaleString("pt-BR", {style:"currency",currency:"BRL"})}/mês por empresa. O acesso já incluído em um plano completo é preservado.</p>

      </section>

      <section className={`${styles.section} ${styles.faq}`} id="perguntas"><div><p className={styles.kicker}>ANTES DO PRIMEIRO PLAY</p><h2>Vamos deixar<br/><em>tudo claro.</em></h2><p>Ficou com outra dúvida?<br/>A conversa continua no WhatsApp.</p></div><div className={styles.questions}>{faq.map(([question, answer]) => <details key={question}><summary>{question}<span>+</span></summary><p>{answer}</p></details>)}</div></section>

      <section className={styles.finalCta}><p className={styles.kicker}>MENOS IDEIAS PARADAS. MAIS CONTEÚDO NO MUNDO.</p><h2>Seu próximo vídeo<br/>pode começar <em>agora.</em></h2><p>Conte o que você tem em mente.<br/>Vamos montar uma proposta para a sua rotina.</p><Link className={styles.primary} href="#valores">Contratar meus vídeos <ArrowRight size={17}/></Link><Contact variant="secondary">Tirar dúvidas no WhatsApp</Contact><small>Atendimento pelo WhatsApp da ConnectyHub.</small></section>
    </main>
    </MotionShowcaseProvider>
    <footer className={styles.footer}><div><Link href="/" aria-label="ConnectyHub, início"><ConnectyLogo type="full" tone="white" className="h-6 w-40"/></Link><p>Tecnologia, criatividade e negócios conectados.</p></div><nav aria-label="Rodapé"><Link href="/solucoes">Soluções</Link><Link href="/solucoes-personalizadas">Desenvolvimento</Link><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos</Link></nav><small>© {new Date().getFullYear()} ConnectyHub</small></footer>
    <div className={styles.mobileCta}><Link className={styles.primary} href="#valores">Escolher meus vídeos <ArrowRight size={17}/></Link></div>
  </div>;
}
