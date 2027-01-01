import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
const source = readFileSync('src/components/connectyhub-os/whatsapp-console.tsx', 'utf8');
it('o painel da ConnectyHub e o dos clientes usam o mesmo cartão de agente', () => {
  expect(source.match(/<AgentCard /g)).toHaveLength(2);
  expect(source).not.toContain('Agente / setor ativo');
});
