# Modelos com mídia e prévia WhatsApp — 07/12/2026

## Escopo

Componente compartilhado cliente/admin mantém o azul ConnectyHub fora do celular. Dentro da prévia: fundo bege com desenhos SVG próprios, conversa branca, avatar/ações verdes, campo de mensagem e visualização de imagem/carrossel. Sem copiar ativos privados do WhatsApp. Ampliação, teclado e tela de 390 px preservados.

No estúdio, os formatos Texto, Imagem e Carrossel ficam visíveis. Upload JPG/PNG até 5 MB, validação real do arquivo e cota existente da organização. Carrossel de 2–10 cartões com imagem, texto fixo até 160 caracteres e uma resposta rápida comum; suporta reordenação. Marketing obrigatório no carrossel. Variáveis/exemplos continuam no corpo principal. Vídeo, documento, variáveis por cartão e CTAs URL/telefone não fazem parte desta implementação.

## Editor de carrossel com seleção múltipla

O botão **Selecionar imagens** abre um seletor múltiplo; os arquivos ocupam cartões vazios e depois criam novos cartões, até dez. Cada nome de arquivo vira um texto inicial editável (sem extensão; hífens e sublinhados viram espaços). Esse texto aparece abaixo da imagem no WhatsApp, não é uma renomeação do original. Textos personalizados são preservados ao trocar a foto.

As imagens ficam em um único editor horizontal, com fotos maiores, edição individual, troca, remoção, reordenação, setas e navegação numerada. O upload mostra progresso; uma falha isolada conserva os demais arquivos e permite tentar somente os pendentes. Todas as imagens do lote são validadas antes de começar. O endpoint privado existente continua recebendo um arquivo por requisição, sem alteração no contrato Meta, nas permissões ou nas tabelas.

Validação local desta evolução: TypeScript e ESLint aprovados, 27 testes em seis arquivos (cinco novos de política do editor), sete cenários de navegador de seleção múltipla e sete regressões do estúdio/biblioteca. Incluídos lote de dez fotos, bloqueio de onze antes do upload, falha parcial/retentativa, preservação do texto editado, ordem dos IDs no envio simulado e tela de 390 px sem overflow.

Publicado na release **`f1f246c6d40fe9be7e3ff6f36eb2b43b8c0405e8`**, ativa em **a/3130**, com fallback **`31dba342240a1a8c15e44b34a0f6b862219bd227`** saudável em **b/3131**. Build/TypeScript/145 páginas, smoke geral e de mídia na candidata e no HTTPS público aprovados; Inngest GET assinado mantém 67 funções. Sem migration ou mudança de configuração. IndexNow aceito.

CUA no painel real do Ivan/final 4838: um único seletor múltiplo recebeu três PNGs sintéticos; os três arquivos foram salvos e carregados (800 px) tanto no editor quanto no celular. Textos derivados dos nomes confirmados; edição do terceiro refletiu na prévia; navegação lateral confirmou `scrollLeft=576`, largura útil 440 e conteúdo 1016. Nenhum modelo submetido nem mensagem/campanha disparada. Três objetos de QA removidos após conferir IDs exatos, nomes, tamanho, hash, privacidade e ausência de vínculos; registros/cota liberados em transação, zero linhas restantes. Editor vazio deixado em Carrossel para o titular. Aprovação/entrega reais continuam pendentes conforme a seção de limites.

## Fluxo de mídia

1. Arquivo original privado vinculado à organização e à WABA, com hash de integridade e registro de uso de armazenamento.
2. Envio para aprovação usa Resumable Upload do app para obter `header_handle`. Esse identificador não é usado como media ID de mensagem.
3. Intenção de criação é registrada antes da chamada externa; bloqueio de repetição em resposta incerta. A listagem real permite reconciliar um resultado perdido. Status de aprovação continua vindo da Meta.
4. Campanha consulta modelo aprovado, confere definição e imagens vinculadas. Não pede URL nem outro upload. Preparar/revisar não faz upload na Meta.
5. No envio, resolve automaticamente o media ID por telefone. O cache é renovado após 20 dias ou troca de telefone usando a cópia privada; não grava uma URL de amostra temporária como fonte definitiva. Conserva consentimento, opt-out, idempotência e cobrança existentes.
6. Mudança na definição aprovada invalida o vínculo. Rotação de URL de amostra não invalida. Modelos de mídia criados externamente, sem originais vinculados, ficam indisponíveis para campanha com orientação explícita.

As referências usam o endpoint autenticado de prévia; não há URL pública do bucket. Uma campanha antiga também recebe suas imagens ao carregar a revisão. Originais não são apagados automaticamente ao fechar o editor: limpeza de anexos de rascunhos abandonados permanece pendente.

## Verificação

58 testes em 10 arquivos: política, isolamento de organização/WABA, integridade, arquivos inválidos, idempotência/reconciliação, renovação de mídia, contratos HTTP de sample/upload, autorização de rota, bibliotecas e regressões do transporte/worker. TypeScript e ESLint aprovados antes do build. Navegador local: sete cenários existentes e quatro novos, upload simulado, reordenação e envio de IDs na ordem correta, imagens em tempo real, carrossel deslizante e 390 px sem overflow. Chamadas Meta simuladas; não equivalem a aprovação ou entrega real.

Migration 0251: ensaio BEGIN/ROLLBACK, aplicação aditiva e registro; verificados RLS, privilégios e bucket privado. Backend de Storage existente S3 preservado.

## Referências do contrato

- [Meta — Media card carousel templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/media-card-carousel-templates)
- [Meta — Resumable Upload](https://developers.facebook.com/docs/graph-api/guides/upload/)

## Limites e pendências

Nenhum modelo real foi submetido para aprovação, nem mensagem ou campanha disparada durante os testes. Homologação pelo titular deverá percorrer criação com imagem/carrossel → aprovação Meta → revisão/envio consentido. Modelos legados da Meta não têm importação automática dos originais nesta versão. Importar lista aceita TXT/CSV de telefones; Excel com mapeamento de nomes/colunas permanece fora da alteração do botão. Aviso automático de aprovação/reprovação via WhatsApp não foi implementado; o painel continua consultando enquanto aberto.

## Publicação e observação no domínio público

Release `31dba342240a1a8c15e44b34a0f6b862219bd227` ativada em b/3131; fallback `69f5361b6551bf224e4dab3e9063b52edc2433ad` em a/3130. Build incluindo TypeScript e 145 páginas concluído. Smoke geral e específico de mídia aprovados na candidata e no HTTPS público; Inngest GET assinado manteve 67 funções. IndexNow aceito. O middleware global recusa requisições sem sessão antes de entrar no handler privado; por isso o teste de Cache-Control da resposta 401 foi corrigido para conferir apenas a recusa. O handler autenticado foi testado com private/no-store.

Conferência real por CUA no painel do Ivan: upload de arquivo sintético PNG (18.012 bytes), confirmação de salvamento, leitura autenticada da imagem de 800×420, imagem única e dois cartões no celular ampliado. Navegação horizontal confirmada (`scrollLeft=120`, largura útil 348, conteúdo 468). A primeira leitura de um arquivo ficou quebrada; GET autenticado posterior e nova montagem carregaram o mesmo arquivo. Três novos uploads e suas leituras funcionaram sem repetir a falha; causa da ocorrência inicial não confirmada. Não se afirma que houve correção de uma causa identificada.

Quatro originais sintéticos de QA: identidade conferida por IDs exatos, nome, tamanho e SHA-256; ausência de vínculo com modelos confirmada; leituras públicas recusadas; objetos removidos pelo Storage e registros/cota removidos em transação. Nenhum arquivo do usuário foi apagado. Nenhum template foi criado na Meta e nenhuma mensagem enviada. O teste de campanha local usou modelo aprovado simulado e confirmou imagem automática/ausência de campo de URL ou novo upload.
