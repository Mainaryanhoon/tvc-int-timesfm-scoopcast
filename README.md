# ScoopCast Demand Planner

ScoopCast is a demand-planning demo for sales, revenue, and inventory. The Next.js dashboard calls a FastAPI service, which uses TimesFM 3.0 for numerical forecasts and can optionally use Gemini to write executive insights.

## Run locally

Use Python 3.11 or 3.12 and Node.js 20.9 or later. Start the API and dashboard in separate terminals.

```bash
cd timesfm_retail_mvp
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

```bash
cd project
npm ci
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run dev
```

Open `http://localhost:3000`. The API health check is at `http://127.0.0.1:8000/api/health`. The first API start may download TimesFM model weights.

The original Streamlit interface remains available with `python -m streamlit run app.py` from `timesfm_retail_mvp`.

## Cloud Run

The Next.js dashboard and FastAPI service are separate Cloud Run services. See [CLOUD_RUN.md](./CLOUD_RUN.md) for image build and deployment steps.

The sample Aura Fashion CSV data is demo data. The API currently keeps uploaded datasets in process memory and does not provide user authentication; use demo data only until persistent storage and access controls are added.
