# TikTok Shop: respostas do questionário de segurança

Rascunho de 01/01/2027. **Nada foi enviado nem salvo no portal.** As respostas em inglês só podem ser usadas depois de concluir a lista "Antes de enviar".

## Antes de enviar
Conferido no servidor e no código em 01/01/2027.

| # | Situação encontrada | O que fazer |
|---|---|---|
| 1 | `backup_0172_conversation_messages` (34 registros de mensagens, de ConnectyHub Interno e Vision Business Group, e alguns sem empresa identificada) responde sem login pela API pública. Outras duas cópias antigas têm a mesma falha, mas estão vazias. | **Fechado em 01/01/2027** (migração 0389); leitura sem login agora dá 401 e nada foi apagado. Falta decidir a exclusão. Os 34 registros têm texto e telefone. |
| 2 | Next.js 16.3.2 e sharp 0.35.3 no ar, com avisos críticos ou altos. O GHSA-2464-fhr4-w9xw (imagem SVG, execução de código sem login) cita Linux com glibc, que é o nosso caso, e pede sharp 0.35.5 ou mais novo. Exploração não testada. | Atualizar (Next 16.5.3, sharp 0.35.6), testar e publicar. |
| 3 | 51 atualizações do sistema e reinício do servidor pendentes. | Aplicar e reiniciar em horário combinado. |
| 4 | SSH oferece login por senha. Nos últimos 30 dias só houve entrada por chave, e as senhas de root e ubuntu estão bloqueadas. Cerca de 12,6 mil tentativas em 24 h. | Desligar senha no SSH e bloquear insistentes. |
| 5 | Nenhum usuário com verificação em duas etapas na plataforma. | Tela pronta e testada em 01/01/2027; falta publicar e o administrador ligar. |
| 6 | Disco do servidor e cópias diárias sem criptografia própria. As cópias ficam no mesmo servidor. | Cópias criptografadas desde 01/01/2027, com recuperação testada. Falta guardar uma fora do servidor; o disco segue sem criptografia própria. |
| 7 | Duas chaves internas do Inngest ficam em texto no arquivo do proxy (acesso só do administrador) e apareceram no registro desta sessão em 01/01/2027. | Trocar as duas. |
| 8 | Hospedagem nos Estados Unidos; a política de privacidade não informa isso. | Incluir no texto público, com aprovação. |

## Segurança

| Pergunta | Resposta | Texto em inglês | Pode usar hoje? |
|---|---|---|---|
| Política de segurança publicada? | Sim | We maintain an Information Security and Data Protection Policy, approved by the company owner and reviewed yearly. Attached. | Só após aprovar a política |
| Segregação e proteção de rede? | Sim | A default-deny firewall exposes only web and administration ports. Databases and internal services are bound to private interfaces and run in isolated container networks. Web traffic is logged and abusive addresses are blocked. | Sim |
| Antivírus nos computadores? | Sim | Work computers run active antivirus with real-time protection and updated signatures. | Conferido só no computador do titular; confirmar os outros |
| Controle de acesso e privilégio mínimo? | Sim | Access is limited by role. Customer data is separated per company by database row-level security. Server administration uses keys only. | Após itens 1, 4 e a política |
| Classificação e criptografia em trânsito e em repouso? | Sim, com ressalva | Data is classified in four levels. All traffic uses HTTPS (TLS 1.3 supported). Integration tokens are encrypted at rest with AES-256-GCM. Backups are encrypted. Full-disk encryption is not currently enabled on the database server. | Após o item 6 e a política |
| Resposta a incidentes? | Sim | Our policy defines reporting channels, roles, containment, assessment and notification steps. | Após aprovar a política |
| Gestão de vulnerabilidades? | Sim | Operating system security updates are automatic. Platform dependencies are checked weekly and before each release, with remediation deadlines by severity. | Após itens 2, 3 e a política |

## Privacidade

| Pergunta | Resposta | Texto em inglês | Pode usar hoje? |
|---|---|---|---|
| Violação nos últimos 3 anos, comunicada ou de comunicação obrigatória? | Não (titular, 01/01/2027: empresa nova, sem clientes e sem vazamento conhecido) | No such incident has been notified, and we are not aware of any that legally required notification. | **Confirmar antes de enviar.** O titular respondeu sem tratar do item 1. Os registros disponíveis não mostram outro acesso, mas cobrem só as últimas horas. Avaliar com advogado se há dever de comunicar |
| Reclamação sobre dados pessoais nos últimos 3 anos? | Não (titular, 01/01/2027) | No complaints or notices have been received. | Sim |
| Países dos dados? | Estados Unidos | Primary hosting and database: United States. Media files are stored on Cloudflare R2. | Confirmar a região do R2 |
| Política interna de proteção de dados? | Sim | Covered by section 8 of the attached policy, reviewed yearly. | Após aprovar a política |
| Ajuda a excluir, atualizar ou fornecer dados? | Sim | — | Sim |
| Política de privacidade atualizada? | Sim | https://www.connectyhub.com.br/privacidade | Após incluir TikTok Shop e o item 8 |
| Encarregado de dados (DPO)? | Sim: Magno, titular (confirmado em 01/01/2027) | connectyhub02@gmail.com | Sim |
| Processo para avisar violações? | Sim | — | Após aprovar a política |
| Exclui os dados ao fim do contrato? | Sim | Data received from TikTok Shop is deleted within 30 days after disconnection or contract end, except records required by law. Backups expire after about seven days. | A exclusão precisa ser programada na integração |
| Certificação ISO ou SOC 2? (opcional) | Não | — | Sim |

## Permissões ligadas no rascunho
23 de 31. Fora: saúde da conta de criador, produtos globais (categoria, ler, alterar, excluir e tradução de imagem), loja global e informações de resgate. A permissão de pedidos mostra "Acesso a dados confidenciais: Sem acesso"; esse pedido é separado e não foi feito.
