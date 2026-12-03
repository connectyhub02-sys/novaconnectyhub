# Landing de vídeos compacta e navegação pública — 03/12/2026

Pedido do titular: diminuir cards, botões e espaços no desktop e principalmente no celular; retirar Agentes de IA e Todas as soluções do menu Soluções; corrigir Planos na landing de vídeos; padronizar o cabeçalho da API.

- Ritmo vertical e larguras da landing reduzidos; previews menores, comparação referência/clone em duas colunas também no celular, com ampliação do vídeo. Controles de referência separados dos cards.
- Quantidades de edição e clone lado a lado, total e condições compactos; mudanças de CSS limitadas à landing. Valores e lógica comercial preservados. CTAs principais e campos mantêm 44px; entradas numéricas mantêm 16px para uso no celular.
- Cabeçalho público compartilhado por home, soluções, desenvolvimento, vídeos e agora API. Soluções contém apenas desenvolvimento e produção de vídeos, no desktop e celular. Na landing de vídeos, Planos aponta para #valores; nas demais páginas, preserva /#planos (planos gerais).
- Browser local em 320/400/768/1440px, sem overflow horizontal e sem erros JS. Em 400px, altura total foi de 7.736 para 5.370px (~31% menor), card de 350 para 240px e comparação de 1.556 para 726px. Em 1440px, página de 6.996 para 5.253px (~25% menor). Medição compara página pública anterior com a mesma página local usando configuração de teste, sem envio de conta/pagamento.
- Menu API conferido em 400/1440px; duas opções em Soluções, Entrar/Teste grátis e navegação compartilhada. Clique em Planos permaneceu na landing e exibiu contratação. Ampliação do vídeo, troca de referência e preços mistos R$3.128 avulso / R$3.230 primeiro mês mantidos. ESLint aprovado. Fixture temporária removida antes do commit; build e verificação pública serão registrados após a ativação.

Capturas locais: C:/Users/conne/.codex/visualizations/video-compact-{400,1440}-20261203.png e api-menu-{400,1440}-20261203.png. Nenhuma alteração de banco, autorização, catálogo, preços ou cobrança nesta entrega.