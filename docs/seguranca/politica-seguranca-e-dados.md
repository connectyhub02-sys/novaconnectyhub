# Política de Segurança da Informação e Proteção de Dados — ConnectyHub

**Situação:** rascunho de 01/01/2027. Só passa a valer depois da aprovação do titular.
**Responsável pela política:** titular da ConnectyHub. **Encarregado de dados:** Magno, titular da ConnectyHub, connectyhub02@gmail.com.
**Revisão:** uma vez por ano e depois de qualquer incidente grave.

Vale para a plataforma, o servidor, as cópias de segurança, os computadores de trabalho e toda pessoa ou ferramenta com acesso a dados de clientes.

## 1. Segurança da rede e do servidor
- Só ficam abertas para a internet as portas do site (80 e 443) e da administração (22). Bancos, filas e serviços internos não recebem conexão direta de fora.
- A administração do servidor é feita somente por chave, nunca por senha.
- Cada serviço roda isolado e, sempre que possível, sem privilégios de administrador.
- O tráfego do site é registrado e endereços abusivos são bloqueados.

## 2. Controle de acesso
- Cada pessoa recebe só o acesso necessário para sua função, com conta própria.
- Os dados de cada empresa cliente ficam separados por regras no banco. Nenhuma tabela com dados pessoais pode ficar sem essa trava, inclusive cópias temporárias.
- Contas administrativas usam verificação em duas etapas onde o serviço oferecer.
- O acesso é retirado no mesmo dia em que deixa de ser necessário. A lista de acessos é revista a cada três meses.

## 3. Classificação e criptografia dos dados
| Classe | Exemplos | Regra |
|---|---|---|
| Restrito | Senhas, chaves, tokens, documentos | Criptografado; nunca em conversa, código ou registro |
| Confidencial | Dados de compradores, conversas, pedidos | Acesso só pela empresa dona e pelo suporte necessário |
| Interno | Configurações e relatórios internos | Só a equipe |
| Público | Site e catálogos publicados | Livre |

- Toda comunicação pela internet usa HTTPS.
- Tokens de integrações são criptografados (AES-256-GCM) antes de serem gravados.
- Chave que aparecer onde não devia é trocada.

## 4. Cópias de segurança
- Cópia diária do banco e das configurações, guardada por cerca de sete dias, com acesso restrito ao administrador.
- As cópias são criptografadas (RSA 4096 com chave de sessão própria). O servidor só tem a chave pública; a chave que abre fica fora dele, com o responsável.
- Cópias temporárias feitas durante manutenção ficam fora do alcance da internet e são apagadas quando a manutenção for confirmada.

## 5. Vulnerabilidades e atualizações
- Correções de segurança do sistema são instaladas automaticamente; reinícios pendentes são feitos em até 7 dias.
- As bibliotecas da plataforma são conferidas toda semana e antes de cada publicação.
- Prazo para corrigir: crítica explorável pela internet, 48 horas; alta, 7 dias; média, 30 dias; baixa, na próxima atualização.
- Exceções são registradas com motivo e data para resolver.

## 6. Computadores de trabalho
- Antivírus ativo e atualizado, sistema atualizado e tela com bloqueio.
- Dados de clientes não ficam guardados em computador pessoal além do necessário para a tarefa.

## 7. Incidentes
1. **Avisar:** qualquer suspeita vai na hora para o titular e para o encarregado, pelo e-mail de contato publicado.
2. **Conter:** o responsável técnico fecha o acesso, troca chaves e preserva os registros.
3. **Avaliar:** quais dados, de quantas pessoas, por quanto tempo e qual o risco.
4. **Comunicar:** parceiros e clientes afetados em até 48 horas após a confirmação. Autoridade (ANPD) e titulares dos dados no prazo legal, quando houver risco relevante.
5. **Aprender:** registro do ocorrido e da correção em até 10 dias.

O titular decide a comunicação externa. O responsável técnico executa a contenção. O encarregado fala com titulares de dados e autoridades.

## 8. Dados pessoais
- Coletamos só o necessário para a função que o cliente ligou. Não vendemos dados.
- Dados recebidos do TikTok Shop servem apenas para operar a loja de quem autorizou: produtos, pedidos, envio, devoluções e atendimento.
- Pedidos de acesso, correção ou exclusão são respondidos em até 15 dias.
- Quando a loja desconecta ou o contrato termina, os dados recebidos do TikTok Shop são apagados em até 30 dias, salvo o que a lei obrigar a guardar. As cópias de segurança expiram no prazo do item 4.
- A hospedagem principal fica nos Estados Unidos. Outros fornecedores que tratem dados são avaliados antes do uso.
