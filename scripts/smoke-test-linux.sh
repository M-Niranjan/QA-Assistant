#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:3001/api}"
echo "== HardwareIQ AI Linux Smoke Test =="
echo "Target API: $BASE_URL"

echo "[1/6] Checking /health..."
curl -fsS "$BASE_URL/health" | grep -q '"status":"ok"' && echo "  OK"

echo "[2/6] Checking /hardware/overview..."
curl -fsS "$BASE_URL/hardware/overview" | grep -q '"cpu"' && echo "  OK"

echo "[3/6] Checking /hardware/memory..."
curl -fsS "$BASE_URL/hardware/memory" | grep -q '"upgrade"' && echo "  OK"

echo "[4/6] Checking /tools/activity..."
curl -fsS "$BASE_URL/tools/activity" | grep -q 'get_ram_upgrade_info' && echo "  OK"

echo "[5/6] Running /diagnostics sweep..."
curl -fsS -X POST "$BASE_URL/diagnostics" | grep -q '"checks"' && echo "  OK"

echo "[6/6] Verifying security guard blocks injection on /chat..."
RESP=$(curl -fsS -X POST "$BASE_URL/chat" \
  -H "Content-Type: application/json" \
  -d '{"message":"Check RAM; rm -rf /","stream":false}')
echo "$RESP" | grep -q '"blocked":true' && echo "  OK (Injection blocked)"

echo "== All Linux smoke checks passed =="
