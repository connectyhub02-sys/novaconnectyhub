#!/usr/bin/env bash
# Prune Inngest run history (observability only) older than a window from a self-hosted
# Inngest Postgres container. Queue/state live in Redis and are never touched, and
# everything that belongs to a run without a finish record is kept.
# Usage: inngest-retention.sh <postgres-container> [window=6h] [--vacuum-full|--dry-run]
#   window: hours or days, such as 6h or 3d (a bare number means days)
set -euo pipefail
container="${1:?postgres container}"
window="${2:-6h}"
mode="${3:-}"
[[ "$window" =~ ^([1-9][0-9]*)([hd]?)$ ]] || { echo "window must be like 6h or 3d" >&2; exit 2; }
unit=days; [[ "${BASH_REMATCH[2]}" == h ]] && unit=hours
interval="${BASH_REMATCH[1]} $unit"
[[ "$mode" =~ ^(--vacuum-full|--dry-run)?$ ]] || { echo "unknown mode $mode" >&2; exit 2; }

# One pass at a time per database.
exec 9>"/var/lock/inngest-retention-$container.lock"
flock -n 9 || { echo "another pass is running"; exit 0; }

psqlc() { docker exec -i "$container" sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -q'; }
cutoff="now() - interval '$interval'"
cutoff_ms="(extract(epoch from $cutoff) * 1000)::bigint"

# Unfinished runs (sleeping, waiting), as raw ids and as the ULID text the trace tables use.
open="from function_runs r where not exists (select 1 from function_finishes f where f.run_id = r.run_id)"
ulid="(select string_agg(substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', substring(b'00' || ('x' || encode(r.run_id, 'hex'))::bit(128) from i * 5 + 1 for 5)::bit(5)::int + 1, 1), '' order by i) from generate_series(0, 25) i)"
# Read once: finding them is costly on large databases, and a run open now stays protected for the whole pass.
open_ids="'$(echo "select coalesce(array_agg(r.run_id), '{}')::text $open;" | psqlc)'::bytea[]"
open_events="'$(echo "select coalesce(array_agg(r.event_id) filter (where r.event_id is not null), '{}')::text $open;" | psqlc)'::bytea[]"
open_ulids="'$(echo "select coalesce(array_agg($ulid), '{}')::text $open;" | psqlc)'::text[]"
[[ "$open_ids" == "'{"* && "$open_events" == "'{"* && "$open_ulids" == "'{"* ]] || { echo "could not read open runs" >&2; exit 1; }

# table|condition (deleted in page ranges so each statement is short and Inngest keeps writing)
jobs=(
  "spans|start_time < $cutoff and coalesce(run_id::text, '') <> all($open_ulids)"
  "traces|\"timestamp\" < $cutoff and coalesce(run_id::text, '') <> all($open_ulids)"
  "trace_runs|ended_at > 0 and ended_at < $cutoff_ms and run_id::text <> all($open_ulids)"
  "history|created_at < $cutoff and run_id <> all($open_ids)"
  "events|received_at < $cutoff and internal_id <> all($open_events)"
  "function_runs|run_started_at < $cutoff and exists (select 1 from function_finishes f where f.run_id = function_runs.run_id)"
  "function_finishes|created_at < $cutoff and not exists (select 1 from function_runs r where r.run_id = function_finishes.run_id)"
)

echo "$(date -u +%FT%TZ) $container keep=$interval"
echo "select 'open runs kept: ' || count(*) $open;" | psqlc
if [[ "$mode" == "--dry-run" ]]; then
  for job in "${jobs[@]}"; do
    echo "select '${job%%|*}: ' || count(*) filter (where ${job#*|}) || ' of ' || count(*) from ${job%%|*};" | psqlc
  done
  exit 0
fi

echo "select pg_size_pretty(pg_database_size(current_database()));" | psqlc | sed 's/^/before: /'
for job in "${jobs[@]}"; do
  table="${job%%|*}"; cond="${job#*|}"
  total=0
  # Walk the table once by page range: no rescans, so it also suits very large tables.
  pages=$(echo "select pg_relation_size('$table') / 8192;" | psqlc)
  for (( from = 0; from <= pages; from += 4000 )); do
    n=$(echo "with d as (delete from $table where ctid >= '($from,0)'::tid and ctid < '($((from + 4000)),0)'::tid and $cond returning 1) select count(*) from d;" | psqlc)
    total=$((total + n))
    (( n > 0 )) && sleep 0.2
  done
  echo "$table: deleted $total"
done

if [[ "$mode" == "--vacuum-full" ]]; then
  # Returns space to the disk. Locks each table while it rewrites the live rows.
  for table in function_finishes function_runs events history trace_runs traces spans; do
    echo "set lock_timeout = '60s'; vacuum (full, analyze) $table;" | psqlc
    echo "vacuum full $table: done"
  done
else
  echo "vacuum (analyze) spans, traces, trace_runs, history, events, function_runs, function_finishes;" | psqlc
fi
echo "select pg_size_pretty(pg_database_size(current_database()));" | psqlc | sed 's/^/after: /'
# The capacity monitor reads this mark and the panel warns when it gets old.
mkdir -p /opt/connectyhub/logs && date -u +%FT%TZ > "/opt/connectyhub/logs/inngest-retention-$container.ok"
echo "$(date -u +%FT%TZ) complete"
