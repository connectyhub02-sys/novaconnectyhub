# Homologação do upload social na VPS — 28/11/2026

**Continuação posterior:** o proprietário autorizou o piloto restrito, as migrations foram aplicadas e a primeira ativação revelou uma falha de interface fora da allowlist, seguida de rollback seguro. O estado mais recente está no [relatório do piloto](piloto-upload-social-2026-11-28.md). O texto abaixo preserva o ensaio anterior à autorização.

Continuação do chat `01a22382-2883-78f3-bd36-2f39a2bd6079`, na branch `codex/social-insights-20261128` e no mesmo checkout isolado. O proprietário autorizou qualquer conta acessível e indicou Buffalo Mass como a habitual. Foram preservados os limites: sem posts sociais, campanhas, gastos novos, mudança de permissões, remoção de dados reais ou ativação em produção.

## Resultado de engenharia

O prazo anterior de validação recusava um vídeo válido próximo do teto. Foi reproduzido na VPS com o código da entrega `d0284b01` e corrigido:

| Ensaio | Resultado observado |
|---|---|
| MP4 sintético, 1920×1080, 30 fps, H.264, 3600 s, sem áudio | 2.025.144.457 bytes, aproximadamente 1,89 GiB (94,3% do teto) |
| Validador anterior, decode até 120 s | Falhou por prazo, após 120,445 s |
| Validador corrigido, decode até 900 s | Decodificação completa aprovada em 339,293 s |
| SHA-256 lido em stream | 6,841 s na rodada final; hash registrado no recibo |
| Container temporário | 1 CPU, memória limitada a 1 GiB, rede desabilitada, usuário sem privilégios, raiz somente leitura |
| Memória observada durante decode | Cerca de 115–143 MiB no `docker stats`, sem OOM; pico do cgroup próximo de 1 GiB inclui cache de páginas dos arquivos |
| Produção antes/depois | Health OK, SHA `26caaf923783790721a32a91d44051fceb66e71b`; sem mudança de slot |

O vídeo contém dez segundos de padrão sintético codificado e repetidos por remux até uma hora. Não usa preenchimento artificial para atingir o tamanho. O ensaio não representa todas as combinações de codec, áudio, 4K e 120 fps; o prazo continua limitado e arquivos mais pesados podem ser recusados. Nenhum dado de cliente foi usado como mídia.

Recibos originais copiados do servidor: [antes da correção](evidencias/social-upload-20261128/server-baseline.json) e [validação aprovada](evidencias/social-upload-20261128/server-60m-1080p.json). Script reproduzível: `scripts/benchmark-social-video.cjs`; executa os módulos TypeScript reais transpilados, com dependências de armazenamento não utilizadas substituídas. **O ensaio mede inspeção em disco e hash; não mede upload R2 nem entrega social.**

Os dois containers temporários foram removidos após término. Somente `sample.mp4` e `hour.mp4`, gerados pelo ensaio dentro de `/opt/connectyhub/validation/social-upload-20261128-d0284b01`, foram apagados depois da verificação do caminho. Recibos e scripts foram preservados. Sem escrita no banco de produção ou no R2 nesta rodada, além dos registros normais de sessão do acesso assistido feito pela interface.

## Correções preparadas

- Decode completo de até 15 minutos somente para o worker; upload legado mantém seu prazo curto. Uma thread, saída limitada e protocolos restritos a arquivo/pipe.
- Download limitado a 3 minutos, ffprobe a 20 segundos, lease de inspeção a 25 minutos. O banco serializa globalmente as inspeções, inclusive se uma conexão HTTP cair enquanto o processo anterior continua rodando. Resultados de leases vencidos continuam rejeitados.
- Resposta Inngest com heartbeat quando o upload grande está habilitado, orçamento da rota de 20 minutos. SDK real testado: heartbeat antes da conclusão e envelope final correto, sem chamadas externas. Isso ainda não comprova o caminho completo pelo proxy e pelo Inngest publicado.
- Restrição opcional por empresa em `SOCIAL_LARGE_UPLOAD_ORGANIZATIONS`; overview e escrita recusam empresas fora do piloto antes de consumir dados do arquivo. Limpeza de reservas permanece independente da flag.
- Migration 0233 ajustada antes de sua primeira aplicação. **Não aplicada em produção**; conferir novamente a numeração e a linhagem antes do rollout.

Referências: o [driver HTTP do Inngest v1.44.0](https://github.com/inngest/inngest/blob/v1.44.0/pkg/execution/driver/httpdriver/httpdriver.go) interpreta a resposta de streaming; o [limite de execução do Inngest](https://www.inngest.com/docs/durable-execution/limits) não substitui os limites do host/proxy. O guia instalado do Next 16.3.2 informa que `maxDuration` é metadado utilizável pelo host, não garantia de execução externa.

## Painéis e conta usada

- **Admin / operação própria ConnectyHub Interno:** lista atual de produção aberta em sessão autenticada; publicações e indicadores atuais observados. A release nova não estava publicada.
- **Cliente / Buffalo Mass, usuário Luna:** acesso pelo botão oficial “Acessar painel”. O painel identificou “Acesso administrativo ativo”. Foram abertas a lista social e uma publicação técnica de YouTube já existente. Havia três registros técnicos (YouTube/TikTok), métricas indisponíveis e aviso para selecionar Instagram. Nenhum registro foi criado, editado ou publicado.
- O mecanismo de acesso assistido estabelece sessão do usuário alvo, com trilha administrativa. Mesmo assim, **não equivale a homologar o login direto de um cliente comum** nem a validar o upload novo nessa empresa. A sessão foi devolvida ao Admin OS ao fim.
- Consulta somente leitura de `get_organization_storage_entitlement` confirmou, para **ambas** as empresas: `storage_video_max_bytes=262144000` (**250 MiB**) e `total_storage_limit_bytes=21474836480` (**20 GiB**). O piloto deve respeitar 250 MiB por arquivo. O teto técnico de 2 GiB não aumenta planos nem franquias; nenhum limite comercial foi alterado.
- Os quatro cenários automatizados locais passaram: admin/cliente × 1440/390 px, abas totais/individuais, cobertura parcial, bloqueio de mídia incompatível, variante por rede e pausa/reload/retomada sem reenviar a parte confirmada. Zero overflow/erros. **APIs simuladas**, arquivos e capturas em `tmp/social-insights-ui/`.

## Estado da entrega e próxima autorização

**Implementado:** interface compartilhada das quatro redes, identificação de vídeo, upload retomável, validação longa corrigida e piloto por empresa. **Testado:** 150 testes/29 arquivos, SQL de reserva/isolamento/exclusividade, binários reais, SDK de streaming, quatro cenários UI e inspeção pesada na VPS. ESLint direcionado e build final com TypeScript e **138 páginas** aprovados. Uma tentativa intermediária de build detectou variável de teste fora de escopo; corrigida antes da rodada final. **Publicado:** nenhuma alteração desta branch. A aplicação ativa continua na revisão citada acima.

Para o piloto completo falta autorização específica para preparar/ativar a candidata e aplicar as migrations 0232/0233 no ambiente atendendo as contas reais. A preparação normal reutiliza o slot inativo e exige preservar uma opção de retorno. Proposta concreta:

1. Reconfirmar SHA/numeração, backup de esquema e compatibilidade; preparar imagem imutável da branch revisada, com limites de recursos.
2. Aplicar migrations aditivas e verificar ACL/RLS; manter ampliações OAuth e sincronização de insights desligadas.
3. Habilitar upload retomável somente para **Buffalo Mass** e **ConnectyHub Interno**, por UUIDs conferidos no banco; preservar limites comerciais de cada plano. Não habilitar globalmente com a lista vazia.
4. Validar o caminho navegador → aplicação → reserva → partes R2 → worker → biblioteca em ambos os painéis com mídia sintética **de até 250 MiB**, pausa/reload; confirmar a franquia de armazenamento/operações R2 antes de qualquer uso que possa gerar custo. Sem autorização de custo adicional, interromper se não for possível comprovar cobertura. Não publicar nas redes.
5. Conferir sessão comum do cliente, empresas fora do piloto, dados preservados e rollback da flag com limpeza ainda funcionando. Só ampliar depois do resultado observado.

**Pendências externas mantidas, não reconferidas nos portais nesta rodada:** Meta insights não submetidos; TikTok em análise e leitura `video.list` pendente; YouTube Analytics/consentimento pendentes. Código e benchmark não significam aprovação. Vínculo manual de posts importados, métricas avançadas conforme APIs e publicação piloto autorizada continuam etapas posteriores do plano, sem declaração de conclusão integral.

Referências de acompanhamento: `MAX_REQUEST_7546a32e229437517855f74f757cde600364ba3a36c7ae1a83273a0af384edd5` e `MAX_REQUEST_9d0e0c7ffdaee4469d93f716a6a4556e666c5e1675b818774f6af1181b934784`. Aviso local precede eventual videochamada; contato/configuração seguem com Max. Nenhuma chamada iniciada.
