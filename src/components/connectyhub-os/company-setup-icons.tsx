import {
  AirVent, Apple, Armchair, AtSign, Banknote, Barcode, Bike, Bot, Boxes, Brain, BriefcaseBusiness, Building, Building2, Calculator, CalendarCheck,
  CalendarClock, CalendarDays, CalendarX, Camera, Car, CarFront, Check, ClipboardList, Clock, Code, CreditCard, Dumbbell, Factory, FileText, Flower2,
  Footprints, Gift, Globe, GraduationCap, Handshake, Headphones, Home, Hourglass, IdCard, KeyRound, Laptop, Layers, LifeBuoy, Map, MapPin, MapPinOff,
  Megaphone, MessageCircle, MessageCircleQuestion, Package, PackageOpen, PartyPopper, Percent, PhoneCall, Pill, Pizza, Plug, Presentation, Puzzle,
  QrCode, Repeat, Ruler, Scale, Scissors, Search, ShieldCheck, ShoppingBag, ShoppingCart, Siren, Smile, Sparkles, Store, Sun, Tag, Target, Ticket,
  Timer, TrendingUp, Truck, Undo2, User, UserCheck, Users, Utensils, UtensilsCrossed, Video, Wallet, Wrench, X, Zap, type LucideIcon,
} from "lucide-react";
import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { iconTones, type IconTone } from "@/lib/ui/icon-tones";
import { cn } from "@/lib/utils";

// A symbol for every question and every answer, so the person recognises the subject before reading it.
type Mark = readonly [LucideIcon, IconTone];

/** By question id, plus the screens that are not questions. */
export const questionMarks: Record<string, Mark> = {
  activity: [BriefcaseBusiness, "identidade"], address: [MapPin, "logistica"], agent: [Bot, "aprendizado"], whatsapp: [QrCode, "atendimento"], networks: [AtSign, "estilo"], google: [Video, "midia"], final: [PartyPopper, "vendas"],
  team: [Users, "atendimento"], place: [MapPin, "logistica"], arrival: [CalendarClock, "tempo"], at_client: [Car, "logistica"], video: [Video, "midia"], accepts_calls: [PhoneCall, "voz"], book_calls: [CalendarClock, "voz"], appointments: [CalendarDays, "tempo"],
  choose_person: [UserCheck, "atendimento"], hours: [Clock, "tempo"], duration: [Timer, "tempo"], buffer: [Hourglass, "tempo"], payments: [Wallet, "vendas"],
  dine_in: [Utensils, "vendas"], tables: [Armchair, "vendas"], tables_count: [Armchair, "vendas"], tables_seats: [Users, "vendas"], tables_join: [Puzzle, "vendas"], tables_minutes: [Timer, "tempo"], tables_walkin: [Footprints, "atendimento"],
  delivery: [Bike, "logistica"], pickup: [PackageOpen, "logistica"], preorder: [CalendarDays, "tempo"],
  areas: [Layers, "identidade"], first_paid: [Banknote, "vendas"], documents: [FileText, "midia"], insurance: [IdCard, "identidade"], insurance_names: [ClipboardList, "identidade"], follow_up: [Repeat, "tempo"], urgent: [Siren, "alerta"],
  evaluation: [Search, "conversa"], deposit: [Banknote, "vendas"], class_type: [GraduationCap, "aprendizado"], class_size: [Users, "aprendizado"], trial: [Ticket, "vendas"], plans: [CreditCard, "vendas"],
  deals: [Handshake, "vendas"], region: [Map, "logistica"], visit: [Home, "logistica"], stock: [CarFront, "vendas"], trade_in: [Repeat, "vendas"], test_drive: [KeyRound, "tempo"],
  visit_fee: [Banknote, "vendas"], photo_quote: [Camera, "midia"], emergency: [Siren, "alerta"], diagnosis_fee: [Search, "vendas"], towing: [Truck, "logistica"],
  sells_where: [Globe, "vendas"], storefront: [Store, "vendas"], returns: [Undo2, "tempo"], wholesale: [Boxes, "vendas"], part_check: [Barcode, "conversa"], prescription: [Pill, "alerta"],
  country: [Globe, "logistica"], quote: [Calculator, "vendas"], software_focus: [Target, "conversa"], demo: [Presentation, "midia"], free_trial: [Gift, "vendas"], insurance_types: [ShieldCheck, "identidade"], claims: [LifeBuoy, "alerta"], offers: [ShoppingBag, "vendas"],
  source: [Search, "conversa"], goal: [Target, "aprendizado"],
};

const answerMarks: Record<string, Mark> = {
  sim: [Check, "atendimento"], nao: [X, "neutro"],
  "place.own": [Building2, "identidade"], "place.client": [Car, "logistica"], "place.both": [Map, "vendas"], "place.none": [Laptop, "midia"],
  "arrival.scheduled": [CalendarCheck, "tempo"], "arrival.walkin": [Footprints, "atendimento"], "arrival.both": [Layers, "conversa"], "at_client.scheduled": [CalendarCheck, "tempo"], "at_client.agree": [MessageCircle, "conversa"],
  "appointments.sim": [CalendarCheck, "tempo"], "appointments.nao": [CalendarX, "neutro"], "choose_person.sim": [UserCheck, "atendimento"], "choose_person.nao": [Users, "neutro"],
  "payments.pix": [QrCode, "atendimento"], "payments.card": [CreditCard, "conversa"], "payments.boleto": [Barcode, "neutro"], "payments.on_site": [Banknote, "vendas"],
  "insurance.private": [Wallet, "vendas"], "insurance.plans": [IdCard, "identidade"], "insurance.both": [Layers, "conversa"], "follow_up.none": [CalendarX, "neutro"], "evaluation.some": [Layers, "conversa"],
  "class_type.individual": [User, "identidade"], "class_type.group": [Users, "aprendizado"], "trial.scheduled": [CalendarCheck, "tempo"], "trial.walkin": [Footprints, "atendimento"], "plans.monthly": [CalendarDays, "tempo"], "plans.package": [Package, "vendas"], "plans.single": [Ticket, "conversa"],
  "deals.sale": [Tag, "vendas"], "deals.rent": [KeyRound, "identidade"], "visit.scheduled": [CalendarCheck, "tempo"], "visit.both": [Layers, "conversa"], "visit.agree": [MessageCircle, "conversa"], "visit.time": [CalendarCheck, "tempo"], "visit.period": [Sun, "emoji"],
  "stock.new": [Sparkles, "vendas"], "stock.used": [Car, "neutro"], "visit_fee.credit": [Percent, "vendas"],
  "sells_where.brazil": [Globe, "conversa"], "sells_where.region": [MapPin, "logistica"], "sells_where.both": [Map, "vendas"], "sells_where.store": [Store, "vendas"],
  "part_check.model": [CarFront, "conversa"], "part_check.plate": [IdCard, "identidade"], "part_check.code": [Barcode, "neutro"], "part_check.photo": [Camera, "midia"],
  "quote.now": [MessageCircle, "conversa"], "quote.after": [CalendarCheck, "tempo"], "software_focus.sales": [ShoppingCart, "vendas"], "software_focus.support": [Headphones, "atendimento"],
  "offers.product": [Package, "vendas"], "offers.service": [Wrench, "conversa"], "offers.both": [Layers, "aprendizado"],
  "source.social": [AtSign, "estilo"], "source.search": [Search, "conversa"], "source.friend": [Users, "atendimento"], "source.ad": [Megaphone, "voz"], "source.other": [MessageCircleQuestion, "neutro"],
  "goal.answer": [Zap, "emoji"], "goal.sell": [TrendingUp, "vendas"], "goal.schedule": [CalendarDays, "tempo"], "goal.content": [Camera, "midia"], "goal.ads": [Megaphone, "voz"],
};
export const answerMark = (question: string, option: string): Mark | undefined => answerMarks[`${question}.${option}`] ?? answerMarks[option];

export const activityIcons: Record<AgentActivityId, LucideIcon> = {
  generic_sales: ShoppingBag, pizzaria_delivery: Pizza, restaurante_lanchonete: UtensilsCrossed, farmacia: Pill, moda_varejo: Tag, estetica_clinica: Flower2, esteticista: Flower2, barbearia_salao: Scissors, barbeiro: Scissors,
  academia_suplementos: Dumbbell, personal_trainer: Dumbbell, loja_suplementos: Dumbbell, servicos_locais: Wrench, educacao_cursos: GraduationCap, professor_particular: GraduationCap, imobiliaria: Building, corretor_imoveis: KeyRound,
  autopecas: Car, ecommerce: ShoppingCart, advogado: Scale, escritorio_advocacia: Scale, contador: Calculator, escritorio_contabilidade: Calculator, dentista: Smile, clinica_odontologica: Smile, arquiteto: Ruler, escritorio_arquitetura: Ruler,
  eletricista: Plug, empresa_eletrica: Plug, encanador: Wrench, empresa_hidraulica: Factory, tecnico_ar_condicionado: AirVent, empresa_climatizacao: AirVent, corretor_seguros: ShieldCheck, corretora_seguros: ShieldCheck,
  oficina_mecanica: Wrench, mecanico: Wrench, revenda_veiculos: CarFront, psicologo: Brain, clinica_psicologia: Brain, nutricionista: Apple, fotografo: Camera, agencia_marketing: Megaphone, empresa_software: Code,
};

export const placeMarks = { fixed: [MapPin, "logistica"], none: [MapPinOff, "neutro"], allDay: [Sun, "emoji"], choose: [Clock, "tempo"] } satisfies Record<string, Mark>;

export function MarkTile({ mark, large = false, className }: { mark: Mark | undefined; large?: boolean; className?: string }) {
  if (!mark) return null;
  const [Icon, tone] = mark;
  return <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-xl", large ? "size-12" : "size-9", className)} style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}><Icon className={large ? "size-6" : "size-[18px]"} /></span>;
}
