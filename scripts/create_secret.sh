#!/usr/bin/env bash
set -euo pipefail

SECRET_NAME="${1:-safarsaathi/prod}"
if [[ ! -f .env ]]; then
  echo "Missing .env in repo root" >&2
  exit 1
fi

python - <<'PY' | xargs -0 -I{} aws secretsmanager create-secret --name "$SECRET_NAME" --secret-string "{}" || \
python - <<'PY' | xargs -0 -I{} aws secretsmanager put-secret-value --secret-id "$SECRET_NAME" --secret-string "{}"
import json
from pathlib import Path

keys = [
    "ANTHROPIC_API_KEY",
    "GOOGLE_MAPS_API_KEY",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN",
    "ELEVENLABS_API_KEY",
    "ELEVENLABS_VOICE_ID",
    "APPROVAL_SECRET",
    "VAPID_PRIVATE_KEY",
]
env = {}
for line in Path(".env").read_text().splitlines():
    line = line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    k, v = line.split("=", 1)
    env[k.strip()] = v.split("#", 1)[0].strip()

payload = {k: env.get(k, "") for k in keys if env.get(k, "")}
print(json.dumps(payload), end="")
PY
echo "Secret $SECRET_NAME updated without echoing values."
