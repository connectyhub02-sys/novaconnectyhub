# Operações da VPS

## Índice de contatos comerciais

O serviço de consultas lê somente `/app/data/company-phones/phones.idx`, montado como
somente leitura pelo Compose. A geração fica fora do processo web. Para atualizar,
use a competência publicada na [Receita Federal](https://arquivos.receitafederal.gov.br/index.php/s/YggdBLfdninEJX9).
Exemplo para dezembro de 2026, com o [espelho da Casa dos Dados](https://dados-abertos-rf-cnpj.casadosdados.com.br/arquivos/).

```sh
nice -n 15 ionice -c 3 python3 deploy/ops/company-phones.py 2026-12 --mirror-date 2026-12-13
```

Sem `--mirror-date`, o script lê os arquivos diretamente da Receita. Verifique 12 GiB livres.
Cada ZIP deve ter o tamanho indicado pela Receita e passar pela leitura completa com CRC.
É possível repetir a execução interrompida para retomar partes do mesmo mês. A troca do arquivo é
atômica e a aplicação não exige reinício para atualizar o mês. A rotina não agenda downloads.
Para a primeira instalação, conclua a carga antes de montar a pasta `published`.

O arquivo tem cabeçalho ASCII de oito bytes (AAAA-MM e LF), seguido de linhas únicas
ordenadas em locale C de 31 bytes (16 caracteres de SHA-256 do DDD e telefone, 14 do CNPJ e LF).
Só entram os dois campos de telefone de estabelecimentos ativos. O resumo de um telefone não é
anonimização. Mantenha o diretório privado e fora da web. Não publique o índice no Git.
Uma base ausente ou inválida gera indisponibilidade sem tentar novamente o fornecedor pago.

- `inngest-retention.sh <container-postgres> [dias=3] [--vacuum-full]`: apaga o histórico de execuções do Inngest
  (spans, traces, trace_runs, history, events e execuções concluídas) mais antigo que N dias, em lotes. A fila e o
  estado em andamento ficam no Redis e não são tocados; execuções não concluídas são preservadas. `--vacuum-full`
  só na primeira vez (devolve espaço ao disco; trava cada tabela por alguns minutos).
- `connectyhub-inngest-retention.cron`: instalado em `/etc/cron.d/connectyhub-inngest-retention` (06:30/06:45 UTC).
  Instalação: copiar o script para `/opt/connectyhub/ops/` (LF, chmod 750) e o cron para `/etc/cron.d/` (chmod 644).

## Limpeza de hora em hora (30/12/2026)

Substitui a agenda e o prazo acima. Por decisão do titular, `connectyhub-inngest-retention.cron` limpa a ConnectyHub no minuto 20 e a Vision no minuto 40 de cada hora, e guarda seis horas (`6h`). O script remove também eventos e resumos, sem cópia, e preserva tudo o que pertence a execuções sem encerramento. Percorre cada tabela uma vez, por faixa de páginas. `--dry-run` só conta. `--vacuum-full` devolve espaço ao disco e trava cada tabela enquanto a reescreve.

O arquivador `/opt/connectyhub/retention/retention.py`, que copiava os registros para o R2, teve o timer `connectyhub-retention.timer` desligado. As cópias já enviadas permanecem no R2 e a chave `/var/lib/connectyhub-retention/archive.key` continua necessária para lê-las.

Ao concluir, o script grava `/opt/connectyhub/logs/inngest-retention-<container>.ok`. O monitor publica a mais antiga das duas horas em `capacity.json` (`logsCleanedAt`) e a tela de Infraestrutura avisa quando passa de três horas.
