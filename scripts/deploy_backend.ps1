param(
  [switch]$Guided
)
$ErrorActionPreference = "Stop"

sam build --use-container -t infra/template.yaml
if ($Guided) {
  sam deploy --guided
} else {
  sam deploy --no-confirm-changeset
}
