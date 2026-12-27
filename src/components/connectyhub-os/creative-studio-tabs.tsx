'use client';
import { useState, type ReactNode } from 'react';
import { MetaCreativeStudio } from './meta-creative-studio';
import { PanelTabs } from './panel-tabs';
/** Making the art and asking the AI about it, side by side. */
export function CreativeStudioTabs({ companyId, publicationsHref, children }: { companyId: string; publicationsHref: string; children: ReactNode }) {
  const [view, setView] = useState<'criar' | 'analisar'>('criar');
  return <div className="space-y-3"><PanelTabs variant="sub" label="Estúdio de criativos" value={view} onChange={setView} items={[{ id: 'criar', label: 'Criar arte' }, { id: 'analisar', label: 'Analisar com IA' }]}/><div hidden={view !== 'criar'}>{children}</div>{view === 'analisar' && <MetaCreativeStudio companyId={companyId} publicationsHref={publicationsHref}/>}</div>;
}
