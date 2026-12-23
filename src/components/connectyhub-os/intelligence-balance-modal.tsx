"use client";

import {consultationMoney} from '@/lib/intelligence/money';
import { Button } from "@/components/ui/button";
import { DialogFrame } from "@/components/ui/dialog-frame";

interface IntelligenceBalanceModalProps {
  open: boolean;
  onClose: () => void;
  onBuyCredits: () => void;
  availableCredits: number;
  serviceName: string;
  costCredits: number;
  unitLabel: string;
}

export function IntelligenceBalanceModal({
  open,
  onClose,
  onBuyCredits,
  availableCredits,
  serviceName,
  costCredits,
  unitLabel,
}: IntelligenceBalanceModalProps) {
  if (!open) return null;

  return (
    <DialogFrame onClose={onClose} aria-label="Ative as consultas do seu agente" className="fixed inset-0 z-[100] grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700 shadow-2xl">
        <h2 className="text-lg font-semibold text-slate-900">Ative as consultas do seu agente</h2>
        <p>Esta verificação utiliza o saldo de consultas, separado da carteira de IA.</p>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-xs">
          <div>
            Seu saldo: <strong className="text-slate-900">{consultationMoney(availableCredits)}</strong>.
          </div>
          <div>
            Serviço: <strong className="text-slate-900">{serviceName}</strong>.
          </div>
          <div>
            Custo: <strong className="text-emerald-700">{consultationMoney(costCredits)} por {unitLabel}</strong>.
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Agora não
          </Button>
          <Button onClick={onBuyCredits}>Adicionar saldo</Button>
        </div>
      </div>
    </DialogFrame>
  );
}
