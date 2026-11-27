#!/usr/bin/env bash
set -euo pipefail

sam build --use-container -t infra/template.yaml
if [[ "${1:-}" == "--guided" ]]; then
  sam deploy --guided
else
  sam deploy --no-confirm-changeset
fi
