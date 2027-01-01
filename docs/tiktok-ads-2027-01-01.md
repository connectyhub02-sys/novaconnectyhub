# TikTok Ads no painel

Estado em 01/01/2027: código pronto e testado com respostas simuladas. **Nenhuma chamada foi feita à conta real.** Só chamar de operacional depois de conectar a conta da ConnectyHub e conferir resultado, criação e pausa de verdade.

## O que existe

- Tela: `/admin/trafego/tiktok-ads` (sede) e `/dashboard/trafego/tiktok-ads` (cliente, fora do menu e com "Em breve" até a liberação).
- Abas: Campanhas, Criar, Comentários, Leads, Automação, Público.
- API: `/api/dashboard/tiktok-ads` (leitura por `view`, mudança por `action`). O Max usa a mesma rota; o guia dele está em `src/lib/max-panel/guides.ts`.
- Rotinas: avisos 4 vezes por dia; regras, relatórios e leads uma vez por hora.
- Banco: migração `0393_tiktok_ads_panel.sql`, acesso só pelo servidor.

## Regras

- A campanha nasce desligada e só é ligada no último passo. Se a resposta se perde, a nova tentativa repete o mesmo pedido, sem duplicar.
- Ligar, mudar verba e publicar exigem o valor exato confirmado. Mínimos: R$ 50 por dia na campanha e R$ 20 no grupo.
- Todo anúncio precisa de um perfil do TikTok vinculado à conta de anúncios.
- O anunciante paga direto ao TikTok.
- Lead de formulário entra no CRM sem autorização para contato ativo.

## Para ligar

1. Aplicar a migração 0393 e publicar.
2. No servidor: `TIKTOK_ADS_ORGANIZATIONS` com a empresa da ConnectyHub.
3. O dono cola App ID e Secret em Manutenção, "TikTok para Empresas · anúncios".
4. Conectar a conta em TikTok Ads e vincular o perfil do TikTok à conta de anúncios.
5. Depois da prova real, `TIKTOK_ADS_ENABLED=true` e o item no menu do cliente.

## Fora desta entrega

- Comentários em publicações comuns e publicação direta: pedidos em análise no TikTok.
- Mensagens no direct: dependem de outra aprovação (Business Messaging API).
