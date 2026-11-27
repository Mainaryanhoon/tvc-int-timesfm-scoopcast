# Deploy ScoopCast to Cloud Run

The dashboard and forecasting API run as separate Cloud Run services:

- `scoopcast-api`: FastAPI and TimesFM
- `scoopcast-web`: Next.js dashboard, built with the API URL

## Prerequisites

Set your project and region, and make sure you have permissions to enable APIs, create Artifact Registry repositories, run Cloud Build, and deploy Cloud Run services.

```bash
PROJECT_ID="your-gcp-project-id"
REGION="us-central1"
REPOSITORY="scoopcast"
IMAGE_TAG="v0.1.0"
gcloud config set project "$PROJECT_ID"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud artifacts repositories create "$REPOSITORY" \
  --repository-format=docker \
  --location="$REGION"
```

Create the repository only once. If it already exists, skip that command.

## Build and deploy the API first

Run these commands from the repository root:

```bash
gcloud builds submit . \
  --config=timesfm_retail_mvp/cloudbuild.yaml \
  --substitutions="_REGION=${REGION},_REPOSITORY=${REPOSITORY},_IMAGE_TAG=${IMAGE_TAG}"

gcloud run deploy scoopcast-api \
  --image="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY}/scoopcast-api:${IMAGE_TAG}" \
  --region="$REGION" \
  --port=8080 \
  --memory=8Gi \
  --cpu=4 \
  --timeout=900 \
  --max-instances=1 \
  --allow-unauthenticated
```

The API loads TimesFM when the container starts and may download model weights on its first start. Confirm the service is ready before building the frontend:

```bash
API_URL="$(gcloud run services describe scoopcast-api --region="$REGION" --format='value(status.url)')"
curl "$API_URL/api/health"
```

## Build and deploy the dashboard

The API URL is embedded in the frontend at build time:

```bash
gcloud builds submit . \
  --config=project/cloudbuild.yaml \
  --substitutions="_REGION=${REGION},_REPOSITORY=${REPOSITORY},_IMAGE_TAG=${IMAGE_TAG},_API_URL=${API_URL}"

gcloud run deploy scoopcast-web \
  --image="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY}/scoopcast-web:${IMAGE_TAG}" \
  --region="$REGION" \
  --port=8080 \
  --allow-unauthenticated
```

## Demo deployment limitations

These settings are for a demo, not a production security configuration. `--allow-unauthenticated` makes each service publicly reachable. The API currently has no user authentication, allows cross-origin requests, and stores uploaded datasets in process memory. The single-instance setting reduces cross-instance upload issues but uploads can still be lost when an instance restarts. Do not upload sensitive or real customer data until authentication, restricted CORS, and persistent storage are implemented.

For production, also configure Gemini credentials through Secret Manager rather than a committed file or Docker build argument.
