#!/usr/bin/env bash
# Simple health check for BeatSync Plus. Exit 0 when both services respond.
# Usage: ./deploy/healthcheck.sh [base-url]
# Example cron: */2 * * * * /opt/beatsync-plus/deploy/healthcheck.sh https://listen.example.com >> /var/log/beatsync-health.log 2>&1

set -u
BASE_URL="${1:-http://127.0.0.1:8080}"
TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

if [ "$BASE_URL" = "http://127.0.0.1:8080" ]; then
  API="$BASE_URL/health"
  WEB=""
else
  API="$BASE_URL/health"
  WEB="$BASE_URL/"
fi

code=$(curl -fsS -m 5 -o /tmp/beatsync-health.json -w '%{http_code}' "$API" 2>/dev/null || true)
if [ "$code" != "200" ]; then
  echo "$TIME FAIL api $API status=${code:-down}"
  exit 1
fi

body=$(cat /tmp/beatsync-health.json)
if ! echo "$body" | grep -q '"status":"ok"'; then
  echo "$TIME FAIL api $API bad body"
  exit 1
fi

if [ -n "$WEB" ]; then
  webcode=$(curl -fsS -m 5 -o /dev/null -w '%{http_code}' "$WEB" 2>/dev/null || true)
  if [ "$webcode" != "200" ]; then
    echo "$TIME FAIL web $WEB status=${webcode:-down}"
    exit 1
  fi
fi

echo "$TIME OK $body"
