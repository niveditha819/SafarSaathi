# SafarSaathi — AWS Deployment Guide (`ap-south-1`)

This guide deploys the API to **AWS Lambda (Function URL)** + **DynamoDB** + **S3** + **EventBridge Scheduler** via AWS SAM, and the frontend to **AWS Amplify**.

## Prerequisites

1. AWS account + IAM user/role with permissions for CloudFormation, Lambda, DynamoDB, S3, IAM, Scheduler, and Secrets Manager.
2. Configured AWS CLI (`aws configure`, default region `ap-south-1`).
3. [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html) and **Docker Desktop** running (needed for `sam build --use-container` arm64 wheels).

## 1. Export backend requirements

```bash
python -m uv export --directory backend --no-dev --no-hashes --format requirements-txt -o backend/requirements.txt
```

## 2. Create Secrets Manager secret (optional for DemoMode=true)

Populate `.env` with any live API keys (`ANTHROPIC_API_KEY`, `GOOGLE_MAPS_API_KEY`, `ELEVENLABS_API_KEY`, etc.), then run:

```bash
bash scripts/create_secret.sh safarsaathi/prod
```

## 3. Build and deploy backend (SAM)

```bash
bash scripts/deploy_backend.sh --guided
```
On Windows PowerShell:
```powershell
.\scripts\deploy_backend.ps1 -Guided
```
Note the outputs `ApiUrl`, `TableName`, and `BucketName`.

## 4. Deploy frontend (AWS Amplify)

1. Connect your GitHub repository in AWS Amplify Hosting.
2. Set monorepo root directory to `frontend` (uses `frontend/amplify.yml`).
3. Add environment variables in Amplify Console:
   - `VITE_API_BASE_URL` = `<ApiUrl>api` (note: `ApiUrl` ends with `/`, so `<ApiUrl>api`)
   - `VITE_VAPID_PUBLIC_KEY` = your public VAPID key (if using Web Push)
4. Add the SPA rewrite rule in Amplify **Rewrites and redirects**:
   - Source: `</^[^.]+$|\.(?!(css|gif|ico|jpg|jpeg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|mp3)$)([^.]+$)/>`
   - Target: `/index.html`
   - Type: `200 (Rewrite)`

## 5. Update CORS origin and smoke test

Once Amplify provides your domain (e.g. `https://main.xxxx.amplifyapp.com`), redeploy SAM with `FrontendOrigin` set to that exact URL (no trailing slash), then run:

```bash
bash scripts/smoke.sh <ApiUrl>
```

## Switching DemoMode & teardown

- **Demo vs Live:** deploy with `--parameter-overrides DemoMode=false SecretsId=safarsaathi/prod`.
- **Cost safety:** all resources use on-demand / free-tier eligible billing for hackathon traffic; set an AWS Budgets alert of **$5**.
- **Teardown:** run `sam delete --stack-name safarsaathi` and delete the Amplify app in the console.
