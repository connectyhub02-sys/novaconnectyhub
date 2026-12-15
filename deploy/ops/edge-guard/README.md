# Segurança do tráfego (edge guard)

- O Caddy grava todo pedido em `/opt/connectyhub/edge-logs/access.json` (log global `edge`, sem query string e sem cabeçalhos de credencial).
- O arquivo cru gira a cada 50 MiB (6 arquivos, algumas horas de histórico); o histórico de 30 dias fica no banco. Tráfego interno (redes Docker e o IP da própria VPS) é ignorado pela coleta.
- O app lê esse arquivo (montado só leitura em `/app/data/edge`) a cada minuto pelo Inngest (`connectyhub-edge-traffic-guard`), classifica cada IP e grava `edge_traffic_minutes`, `edge_ips` e os bloqueios automáticos em `edge_ip_blocks`.
- `edge-guard-sync.sh` roda a cada 15 s (`connectyhub-edge-guard.timer`) e aplica os bloqueios ativos na tabela nftables `inet connectyhub_guard`, só nas portas 80/443. Também limita conexões novas a 50/s por IP (rajada 300). IPs da `edge_ip_allowlist` nunca são bloqueados.
- Desligar tudo na hora: `systemctl stop connectyhub-edge-guard.timer && nft delete table inet connectyhub_guard`.
- Tela: Admin → Sistema → Segurança (`/admin/seguranca`).
