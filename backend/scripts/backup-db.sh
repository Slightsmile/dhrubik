#!/usr/bin/env bash
#
# Logical backup of the Dhrubik database.
#
#   DATABASE_URL="postgresql://…" ./backend/scripts/backup-db.sh
#
# Writes a timestamped, compressed pg_dump into backups/ and prints its path.
# Schedule it with cron and copy the files off the machine — see
# docs/operations.md.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must be set}"

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd "$script_dir/../.." && pwd)"
backup_dir="${BACKUP_DIR:-$repo_root/backups}"

mkdir -p "$backup_dir"

timestamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
target="$backup_dir/dhrubik-$timestamp.sql.gz"

# --no-owner keeps the dump portable between roles (e.g. local -> Neon).
if ! pg_dump "$DATABASE_URL" --no-owner --no-privileges | gzip -9 >"$target"; then
  echo "backup failed; removing partial file $target" >&2
  rm -f "$target"
  exit 1
fi

size="$(wc -c <"$target" | tr -d ' ')"
echo "backup written: $target (${size} bytes)"
