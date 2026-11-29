# Envio de vídeo do dispositivo — 29/11/2026

## Problema e correção

O envio já existia no formulário e na biblioteca, mas o input nativo aparecia como texto “Escolher arquivo”, sem destaque visual. A correção substitui essa apresentação por um botão azul “Carregar vídeo”, com foco de teclado, altura mínima de 44 px e largura total no celular. O seletor nativo continua responsável por escolher o arquivo do dispositivo.

O componente compartilhado é usado pelo upload retomável e pelo fluxo legado, nos painéis admin e cliente, tanto em Criar publicação como em Biblioteca de mídias. Os estados de preparação, falta de acesso e piloto desabilitado são explícitos. A seleção não salva rascunho nem publica: somente envia para a biblioteca e seleciona o vídeo. Continuam MP4, validação técnica, limite do piloto de 250 MiB e revisão/aprovação separada para publicação.

## Verificação

- Commit `a9ad04ce`, incluindo a correção de status WhatsApp `10093d09`.
- TypeScript e ESLint direcionado aprovados; 14 testes de cliente/rota de upload e resumo WhatsApp aprovados (sete já incluídos na rodada de 27 da correção WhatsApp).
- Prévia local com os componentes reais e dados sintéticos: compositor admin desktop e biblioteca cliente a 390 x 844 px conferidos visualmente. Botão destacado e sem corte na tela móvel. A prévia bloqueia mutações; não equivale a envio real.
- Arquivo sintético preparado: `connectyhub-teste-upload-interface-20261129.mp4`, tela azul, 320 x 180, 24 fps, dois segundos, 2.935 bytes. Sem imagem, áudio ou dados de pessoas.

## Ativação e evidências reais

- **Ativa em produção desde 09h32 BRT:** `a9ad04ce13a47e28d6abd8e8fe4cc5a764aa29fd`, slot a/3130. Slot b mantém `70c7b006` para retorno. Build VPS/139 páginas aprovado. Smoke candidato e público: SHA/health corretos, quatro páginas protegidas/307, seis APIs/401, vinte assets/200, Inngest autenticado/64 funções. Flags preservadas: piloto duas empresas, Facebook convencional e sincronização automática de insights desligados, OAuth adicional sem alteração. Sem migrations.
- **Admin/ConnectyHub Interno:** upload pelo compositor; troca para Biblioteca de mídias preservou o acompanhamento. Resultado pronto e selecionável, com diagnóstico Horizontal · 320 × 180 · 0 min 2 s · H264 · Sem áudio.
- **Cliente/Buffalo Mass (Luna), acesso administrativo assistido:** upload pela biblioteca; recarga preservou o envio; resultado pronto e selecionável, mesmo diagnóstico. Botão também confirmado no compositor do cliente. Acesso assistido encerrado pelo botão Voltar ao Admin OS e URL admin/clientes reconfirmada; não equivale a login direto do cliente.
- **Armazenamento real:** dois registros `ready`, um por organização, 2.935 bytes cada; objeto R2/HEAD 200, tamanho e ETag conferidos, SHA-256 idêntico ao arquivo original. Nenhuma análise com IA. [Recibos de integridade e isolamento](evidencias/interface-upload-20261129/real-uploads.json).
- **Sem publicação:** zero novos `social_posts` e `social_deliveries` desde o início da validação. Os dois arquivos sintéticos permanecem na biblioteca, total 5.870 bytes. O indicador em MB arredonda arquivos tão pequenos para zero; o banco e o objeto preservam o tamanho correto.
- **Responsividade:** criação/biblioteca locais e biblioteca real do cliente a 390 px verificadas. Teste usa viewport do navegador, não aparelho físico Android/iOS. Override de viewport removido ao concluir. Capturas locais em `output/interface-upload-20261129/admin-biblioteca.jpg` e `admin-whatsapp.jpg`.
- O vídeo sintético de dois segundos e baixa resolução gera corretamente alertas de incompatibilidade para alguns destinos e ausência de áudio. Isso não impede guardar o arquivo; não foi usada essa mídia para tentar publicar nas redes.
