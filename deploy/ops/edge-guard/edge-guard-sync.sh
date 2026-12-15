#!/usr/bin/env bash
# ConnectyHub traffic guard: applies the active IP blocks from the database (edge_ip_blocks) to the
# host firewall and limits new connections per IP. Only ports 80/443 are touched: SSH is never
# affected. Runs every 15 s from connectyhub-edge-guard.timer. If the database cannot be read, the
# current firewall set is kept as it is.
set -euo pipefail

TABLE="inet connectyhub_guard"
PSQL=(docker exec -i supabase-db psql -U postgres -d postgres -At -v ON_ERROR_STOP=1)

if ! nft list table $TABLE >/dev/null 2>&1; then
  nft -f - <<'NFT'
table inet connectyhub_guard {
  counter dropped_blocked { }
  counter dropped_flood { }
  set blocked4 { type ipv4_addr; }
  set blocked6 { type ipv6_addr; }
  set allow4 { type ipv4_addr; flags interval; }
  set flood4 { type ipv4_addr; size 65535; flags dynamic,timeout; timeout 1m; }
  set flood6 { type ipv6_addr; size 65535; flags dynamic,timeout; timeout 1m; }
  chain input {
    type filter hook input priority -5; policy accept;
    tcp dport { 80, 443 } ip saddr @blocked4 counter name dropped_blocked drop
    udp dport 443 ip saddr @blocked4 counter name dropped_blocked drop
    tcp dport { 80, 443 } ip6 saddr @blocked6 counter name dropped_blocked drop
    udp dport 443 ip6 saddr @blocked6 counter name dropped_blocked drop
    ip saddr @allow4 accept
    tcp dport { 80, 443 } ct state new add @flood4 { ip saddr limit rate over 50/second burst 300 packets } counter name dropped_flood drop
    tcp dport { 80, 443 } ct state new add @flood6 { ip6 saddr limit rate over 50/second burst 300 packets } counter name dropped_flood drop
  }
}
NFT
fi

blocked=$("${PSQL[@]}" <<'SQL'
select distinct b.ip from public.edge_ip_blocks b
where b.lifted_at is null and (b.expires_at is null or b.expires_at > now())
  and b.ip ~ '^[0-9a-fA-F:.]+$'
  and not exists (select 1 from public.edge_ip_allowlist a where b.ip::inet <<= a.ip::inet);
SQL
)
allowed=$("${PSQL[@]}" -c "select ip from public.edge_ip_allowlist where ip !~ ':' and ip ~ '^[0-9./]+$'")

v4=$(printf '%s\n' "$blocked" | grep -v ':' | grep -E '^[0-9.]+$' | paste -sd, - || true)
v6=$(printf '%s\n' "$blocked" | grep ':' | paste -sd, - || true)
al=$(printf '%s\n' "$allowed" | grep -E '^[0-9./]+$' | paste -sd, - || true)

{
  echo "flush set $TABLE blocked4"
  echo "flush set $TABLE blocked6"
  echo "flush set $TABLE allow4"
  [[ -n $v4 ]] && echo "add element $TABLE blocked4 { $v4 }"
  [[ -n $v6 ]] && echo "add element $TABLE blocked6 { $v6 }"
  [[ -n $al ]] && echo "add element $TABLE allow4 { $al }"
  true
} | nft -f -

count=$(printf '%s\n' "$blocked" | grep -c . || true)
packets() { nft list counter $TABLE "$1" | awk '/packets/ {for (i = 1; i <= NF; i++) if ($i == "packets") print $(i + 1)}'; }
"${PSQL[@]}" -q -c "update public.edge_guard_state set firewall_synced_at = now(), firewall_blocked_count = ${count:-0}, firewall_dropped_packets = $(packets dropped_blocked), firewall_flood_dropped_packets = $(packets dropped_flood) where id = 1"
