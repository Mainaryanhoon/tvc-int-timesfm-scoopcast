# Deploy ScoopCast to Cloud Run

The dashboard and forecasting API run as separate Cloud Run services:

- `scoopcast-api`: FastAPI and TimesFM
- `scoopcast-web`: Next.js dashboard, built with the API URL

## Prerequisites

Set your project and region, and make sure you have permissions to enable APIs, run Cloud Build, and deploy Cloud Run services.

```bash
PROJECT_ID="your-gcp-project-id"
REGION="us-central1"
IMAGE_TAG="v0.1.0"
gcloud config set project "$PROJECT_ID"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
```

The image names below use `gcr.io/$PROJECT_ID`. On projects where Container Registry has been migrated, Google routes these names through Artifact Registry.

## Build and deploy the API first

Run these commands from the repository root:

```bash
gcloud builds submit . \
  --config=timesfm_retail_mvp/cloudbuild.yaml \
  --substitutions="_IMAGE_TAG=${IMAGE_TAG}"

gcloud run deploy scoopcast-api \
  --image="gcr.io/${PROJECT_ID}/scoopcast-api:${IMAGE_TAG}" \
  --project="$PROJECT_ID" \
  --region="$REGION" \
  --port=8080 \
  --memory=8Gi \
  --cpu=4 \
  --timeout=900 \
  --max-instances=1 \
  --no-invoker-iam-check
```

The API loads TimesFM when the container starts and may download model weights on its first start. Gemini insights fall back to calculated summaries unless `GEMINI_API_KEY` is configured. For Gemini, store the key in Secret Manager and attach it with `--set-secrets="GEMINI_API_KEY=YOUR_SECRET_NAME:latest"`; do not put the key directly in a command or commit it.

Confirm the service is ready before building the frontend:

```bash
API_URL="$(gcloud run services describe scoopcast-api --region="$REGION" --format='value(status.url)')"
curl -i "$API_URL/api/health"
```

## Build and deploy the dashboard

The API URL is embedded in the frontend at build time:

```bash
gcloud builds submit . \
  --config=project/cloudbuild.yaml \
  --substitutions="_IMAGE_TAG=${IMAGE_TAG},_API_URL=${API_URL}"

gcloud run deploy scoopcast-web \
  --image="gcr.io/${PROJECT_ID}/scoopcast-web:${IMAGE_TAG}" \
  --project="$PROJECT_ID" \
  --region="$REGION" \
  --port=8080 \
  --no-invoker-iam-check
```

## Demo deployment limitations

These settings are for a demo, not a production security configuration. `--allow-unauthenticated` makes each service publicly reachable. The API currently has no user authentication, allows cross-origin requests, and stores uploaded datasets in process memory. The single-instance setting reduces cross-instance upload issues but uploads can still be lost when an instance restarts. Do not upload sensitive or real customer data until authentication, restricted CORS, and persistent storage are implemented.

For production, also configure Gemini credentials through Secret Manager rather than a committed file or Docker build argument.
