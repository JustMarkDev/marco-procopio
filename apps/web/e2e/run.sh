#!/usr/bin/env bash
# Ardia browser smoke test for the portfolio.
#
# Opens one background tab in Ardia, runs e2e/ardia/smoke.js in it, and closes
# only that tab. Reuses a running dev server; otherwise starts one and stops it.
#
# Usage: bun run test:e2e
#        E2E_BASE_URL=http://localhost:3001 bun run test:e2e
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
app_dir="$(cd "$script_dir/.." && pwd)"
base_url="${E2E_BASE_URL:-http://localhost:3001}"
session="e2e-$$-${RANDOM}-$(date +%s)"

# The dev script listens on 3001; pull the port out of an override when given.
port="${base_url#*://}"
port="${port%%/*}"
port="${port##*:}"
case "$port" in
  "" | *[!0-9]*) port=3001 ;;
esac

# Ardia lives on macOS for now; don't fail CI or Linux checkouts without it.
# The Mac plugin links the CLI into ~/.local/bin, which is not always on a
# non-interactive shell's PATH.
if ! command -v ardia >/dev/null 2>&1 && [ -x "${HOME:-}/.local/bin/ardia" ]; then
  PATH="${HOME}/.local/bin:${PATH}"
fi

if ! command -v ardia >/dev/null 2>&1; then
  echo "ardia CLI not found: skipping the Ardia browser smoke test." >&2
  exit 0
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "curl is required to check the dev server." >&2
  exit 1
fi

server_pid=""
server_listener_pid=""
server_log=""
opened=0

cleanup() {
  status=$?
  trap - EXIT INT TERM

  # `close` only closes tabs this session opened, so the user's tabs stay put.
  if [ "$opened" -eq 1 ]; then
    ardia browse --session "$session" close >/dev/null 2>&1 || true
  fi

  # `bun run dev` is a wrapper: stop the process actually listening too.
  if [ -n "$server_listener_pid" ] && [ "$server_listener_pid" != "$server_pid" ]; then
    kill "$server_listener_pid" 2>/dev/null || true
  fi
  if [ -n "$server_pid" ]; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi

  if [ -n "$server_log" ]; then
    rm -f "$server_log"
  fi

  exit "$status"
}
trap cleanup EXIT INT TERM

if ! curl -fsS -o /dev/null "$base_url" 2>/dev/null; then
  server_log="$(mktemp "${TMPDIR:-/tmp}/marco-procopio-e2e.XXXXXX")"
  echo "Starting the dev server on $base_url..."
  (cd "$app_dir" && exec bun run dev) >"$server_log" 2>&1 &
  server_pid=$!
fi

attempt=0
starts=0
until curl -fsS -o /dev/null "$base_url" 2>/dev/null; do
  attempt=$((attempt + 1))

  if [ -n "$server_pid" ] && ! kill -0 "$server_pid" 2>/dev/null; then
    # A fresh Next.js can stop once to print a security recommendation; the
    # same command starts normally when retried.
    if [ "$starts" -lt 1 ] && grep -q "Retry the same command" "$server_log" 2>/dev/null; then
      echo "The dev server asked to be retried; starting it again..."
      starts=$((starts + 1))
      attempt=0
      (cd "$app_dir" && exec bun run dev) >>"$server_log" 2>&1 &
      server_pid=$!
      continue
    fi

    echo "The dev server stopped before it was ready." >&2
    sed -n '1,80p' "$server_log" >&2 || true
    exit 1
  fi

  if [ "$attempt" -ge 120 ]; then
    echo "The dev server did not answer on $base_url within 120s." >&2
    if [ -n "$server_log" ]; then
      sed -n '1,80p' "$server_log" >&2 || true
    fi
    exit 1
  fi

  sleep 1
done

# Remember the real listener so cleanup stops it, not only Bun's wrapper.
if [ -n "$server_pid" ] && command -v lsof >/dev/null 2>&1; then
  server_listener_pid="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null | head -n 1 || true)"
fi

echo "Opening $base_url in a test tab..."
ardia browse --session "$session" open "$base_url"
opened=1

ardia browse --session "$session" script <"$script_dir/ardia/smoke.js"

ardia browse --session "$session" close
opened=0

echo "Ardia smoke test passed."
