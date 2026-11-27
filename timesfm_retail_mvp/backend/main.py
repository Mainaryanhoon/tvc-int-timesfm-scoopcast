"""Thin FastAPI shell around the existing TimesFM retail engine."""
from __future__ import annotations

import json
import logging
import os
import sys
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from uuid import uuid4

import numpy as np
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from config import SCENARIOS, VISIBLE_SCENARIOS  # noqa: E402
from dashboard.executive_summary import generate_action, generate_evidence_why  # noqa: E402
from data.data_manager import load_csv, series_options  # noqa: E402
from forecast.architecture import build_forecast_result  # noqa: E402
from forecast.timesfm3_engine import TimesFM3Engine  # noqa: E402
from scenarios.inventory import forecast_inventory  # noqa: E402
from scenarios.retail import forecast_retail  # noqa: E402

load_dotenv()
LOGGER = logging.getLogger(__name__)
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
CUSTOM_DATASETS: dict[str, tuple[pd.DataFrame, str, list[str]]] = {}
DEFAULT_DATAFRAME: pd.DataFrame | None = None
ENGINE: TimesFM3Engine | None = None
ALL_MODES = ["sales", "revenue", "inventory"]

REGIONS = [
    {"name": "North America", "share": 0.34},
    {"name": "Europe", "share": 0.27},
    {"name": "APAC", "share": 0.23},
    {"name": "Flagship Retail", "share": 0.16},
]

SCHEMA = {
    "sales_revenue": {
        "file": "aura_apparel_sales_v1.csv",
        "required": ["date", "product_name", "units_sold"],
        "required_for_revenue": ["revenue"],
        "optional_signals": [
            "temperature_c",
            "footfall_index",
            "festival",
            "holiday",
            "promotion_active",
            "category",
            "sku_id",
        ],
        "notes": [
            "date must parse as a calendar day.",
            "One row per product per day. Duplicate dates for the same product are summed.",
            "At least 30 historical rows with a numeric target.",
            "promotion_active is the what-if lever (0 = off, above 1 = sale intensity).",
            "Missing optional signals are filled with 0, except temperature and footfall which repeat the weekday median.",
        ],
    },
    "inventory": {
        "file": "aura_apparel_inventory_v1.csv",
        "required": ["date", "component_id", "component_demand"],
        "optional_signals": [
            "current_inventory",
            "supplier_lead_time_days",
            "supplier_disruption",
            "planned_production_units",
            "scheduled_receipts",
            "plant_maintenance",
            "festival",
        ],
        "notes": [
            "component_id is the apparel SKU name.",
            "component_demand is daily units sold or consumed.",
            "current_inventory is on-hand units; the latest value starts the forward roll.",
        ],
    },
}


class ForecastRequest(BaseModel):
    domain: str = "Sales"
    target: str | None = None
    horizon_days: int = Field(default=50, ge=7, le=90)
    known_future_signals: list[str] | None = None
    promo_start_day: int | None = None
    promo_end_day: int | None = None
    promo_intensity: float = 1.0
    what_if_modifiers: dict[str, str | float | int | bool | None] = Field(default_factory=dict)
    upload_name: str | None = None


def _normalize_upload(raw: bytes) -> tuple[pd.DataFrame, list[str]]:
    try:
        df = pd.read_csv(BytesIO(raw))
    except Exception as exc:
        raise ValueError(f"Unable to read CSV: {exc}") from exc
    df.columns = [str(column).strip().lower() for column in df.columns]
    if "date" not in df.columns:
        raise ValueError("CSV must include a date column")
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df = df.dropna(subset=["date"]).sort_values("date").reset_index(drop=True)
    if df.empty:
        raise ValueError("CSV must contain at least one valid date")

    for column in ("product_name", "component_id", "sku_id"):
        if column in df.columns:
            df[column] = df[column].fillna("").astype(str).str.strip().replace("", np.nan)
    if "product_name" not in df.columns and "component_id" not in df.columns:
        if "sku_id" not in df.columns:
            raise ValueError("CSV must include product_name or component_id")
        df["product_name"] = df["sku_id"]
        df["component_id"] = df["sku_id"]
    else:
        if "product_name" not in df.columns:
            df["product_name"] = df["component_id"]
        if "component_id" not in df.columns:
            df["component_id"] = df["product_name"]
        if "sku_id" in df.columns:
            df["product_name"] = df["product_name"].fillna(df["sku_id"])
            df["component_id"] = df["component_id"].fillna(df["sku_id"])
        df["product_name"] = df["product_name"].fillna(df["component_id"])
        df["component_id"] = df["component_id"].fillna(df["product_name"])
    df = df.dropna(subset=["product_name", "component_id"]).reset_index(drop=True)
    if df.empty:
        raise ValueError("CSV must contain a product_name or component_id value")

    numeric_columns = (
        "units_sold", "revenue", "component_demand", "current_inventory",
        "scheduled_receipts", "planned_production_units", "supplier_lead_time_days",
        "supplier_disruption", "plant_maintenance", "temperature_c", "footfall_index",
        "festival", "holiday", "promotion_active",
    )
    for column in numeric_columns:
        if column in df.columns:
            df[column] = pd.to_numeric(df[column], errors="coerce")

    modes: list[str] = []
    if "units_sold" in df.columns and df["units_sold"].notna().sum() >= 30:
        modes.append("sales")
    if "revenue" in df.columns:
        modes.append("revenue")
    if any(column in df.columns for column in ("component_demand", "units_sold", "current_inventory")):
        modes.append("inventory")
    if not modes:
        raise ValueError("CSV has no supported sales, revenue, or inventory columns")
    return df, modes


def _prepare_dataset(df: pd.DataFrame, domain: str) -> pd.DataFrame:
    out = df.copy()
    if domain in ("Sales", "Revenue"):
        if "product_name" not in out.columns and "component_id" in out.columns:
            out["product_name"] = out["component_id"]
        if "product_name" not in out.columns and "sku_id" in out.columns:
            out["product_name"] = out["sku_id"]
    else:
        if "component_id" not in out.columns and "product_name" in out.columns:
            out["component_id"] = out["product_name"]
        if "component_id" not in out.columns and "sku_id" in out.columns:
            out["component_id"] = out["sku_id"]
        if "component_demand" not in out.columns and "units_sold" in out.columns:
            out["component_demand"] = out["units_sold"]
        if "component_demand" not in out.columns and "current_inventory" in out.columns:
            stock = pd.to_numeric(out["current_inventory"], errors="coerce")
            receipts = (
                pd.to_numeric(out["scheduled_receipts"], errors="coerce").fillna(0)
                if "scheduled_receipts" in out.columns
                else pd.Series(0, index=out.index)
            )
            out["component_demand"] = (receipts - stock.groupby(out["component_id"]).diff()).clip(lower=0)
    return out


def _default_dataset() -> pd.DataFrame:
    global DEFAULT_DATAFRAME
    if DEFAULT_DATAFRAME is None:
        sales = load_csv("Sales")
        inventory = load_csv("Inventory")
        sales["component_id"] = sales["product_name"]
        inventory["product_name"] = inventory["component_id"]
        DEFAULT_DATAFRAME = pd.concat([sales, inventory], ignore_index=True, sort=False)
    return DEFAULT_DATAFRAME.copy()


def _device() -> str:
    try:
        import torch

        if torch.cuda.is_available():
            return "cuda"
    except Exception:
        pass
    return "cpu"


def _history_tail(df: pd.DataFrame, domain: str, target: str, n: int = 120) -> list[dict]:
    cfg = SCENARIOS[domain]
    part = df[df[cfg.series_col].astype(str) == str(target)].copy()
    part[cfg.date_col] = pd.to_datetime(part[cfg.date_col])
    history_col = "current_inventory" if domain == "Inventory" and "current_inventory" in part.columns else cfg.target_col
    part[history_col] = pd.to_numeric(part[history_col], errors="coerce")
    part = part.dropna(subset=[history_col]).sort_values(cfg.date_col).tail(n)
    return [
        {"date": d.strftime("%Y-%m-%d"), "value": float(v)}
        for d, v in zip(part[cfg.date_col], part[history_col])
    ]


def _run(domain: str, df: pd.DataFrame, target: str, horizon: int, promo_start, promo_end, promo_intensity, active_signals: list[str] | None):
    if ENGINE is None:
        raise HTTPException(status_code=503, detail="TimesFM is still loading")
    cfg = SCENARIOS[domain]
    if len(df) < 30:
        raise HTTPException(status_code=400, detail="Need at least 30 rows of history")
    options = series_options(df, domain)
    if target not in options:
        raise HTTPException(status_code=400, detail=f"Unknown target '{target}'. Options: {options[:12]}")

    work = df.copy()
    if active_signals is not None:
        for col in cfg.future_signals:
            if col not in active_signals and col in work.columns:
                work[col] = 0.0

    if domain in ("Sales", "Revenue"):
        raw = forecast_retail(work, domain, [target], horizon, ENGINE, promo_start, promo_end, promo_intensity)
        base = raw["base"]
        p50_scen = raw["scenario"].point[0] if raw.get("has_what_if") else None
        current_stock = 0.0
    else:
        raw = forecast_inventory(work, pd.DataFrame(), target, horizon, ENGINE)
        base = raw["forecast"]
        p50_scen = None
        current_stock = float(raw["current_inventory"]) if np.isfinite(raw["current_inventory"]) else 0.0

    forecast = build_forecast_result(
        domain=domain,
        target_name=target,
        raw_dates=pd.DatetimeIndex(base.dates),
        p50_baseline=base.point[0],
        p10_baseline=base.quantiles[0, :, 0],
        p90_baseline=base.quantiles[0, :, 8],
        horizon_days=horizon,
        p50_scenario=p50_scen,
        current_stock=current_stock,
        lead_time_days=14,
    )
    return forecast, raw


def _fallback_insights(context: dict) -> dict:
    expected = context["forecast_total"]
    baseline = context["baseline_total"]
    change = context["change_percent"]
    target = context["target"]
    days = context["horizon_days"]
    unit = context["unit"]
    peak_date = context["peak_demand_date"]
    direction = "above" if change >= 0 else "below"
    insight = {
        "headline": f"{target} is forecast at {expected:,.0f} {unit} over {days} days, {abs(change):.1f}% {direction} the recent run rate.",
        "rationale": (
            f"TimesFM projects a peak of {context['peak_demand']:.0f} {unit} on {peak_date}; "
            f"the forecast compares with a trailing-history baseline of {baseline:,.0f} {unit}. "
            "Use the dated demand curve to time the next buy and keep commitments aligned with observed signals."
        ),
        "recommended_actions": [
            {
                "title": "Stage the buy to the forecast curve",
                "detail": f"Phase replenishment for {target} against the {days}-day projection instead of placing the full commitment upfront.",
                "impact": f"{expected:,.0f} forecast {unit} covered",
            },
            {
                "title": "Time the campaign to peak demand",
                "detail": f"Concentrate launch media and merchandising ahead of the modeled demand peak on {peak_date}.",
                "impact": f"Peak: {context['peak_demand']:.0f} {unit}",
            },
            {
                "title": "Recheck the plan against live signals",
                "detail": "Refresh the forecast when promotion, footfall, weather, or supply inputs change.",
                "impact": f"{change:+.1f}% vs. recent run rate",
            },
        ],
        "risk_alert": context["risk_alert"],
    }
    return insight


def generate_gemini_insights(context: dict) -> dict:
    fallback = _fallback_insights(context)
    if not GEMINI_API_KEY:
        LOGGER.info("GEMINI_API_KEY is not set; using data-driven executive insight fallback")
        return fallback
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(
            api_key=GEMINI_API_KEY,
            http_options=types.HttpOptions(timeout=12_000),
        )
        prompt = (
            "Act as an Executive Retail Fashion Strategy Advisor briefing a CMO. "
            "Use only facts and numbers in this JSON; do not invent causal evidence or impact estimates. "
            "Return JSON only with headline (one sentence with exact numbers), rationale (2-3 sentences), "
            "exactly 3 recommended_actions (each with title, detail, impact), and risk_alert (one concise warning). "
            "Actions should specify apparel merchandising, campaign, buy, allocation, or markdown moves. "
            "If evidence is insufficient, say so plainly.\n"
            f"Forecast context:\n{json.dumps(context, ensure_ascii=False, default=str)}"
        )
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.2),
        )
        parsed = json.loads(response.text or "")
        actions = parsed.get("recommended_actions")
        if (
            not isinstance(parsed.get("headline"), str)
            or not isinstance(parsed.get("rationale"), str)
            or not isinstance(actions, list)
            or len(actions) != 3
            or not all(isinstance(action, dict) and all(isinstance(action.get(k), str) for k in ("title", "detail", "impact")) for action in actions)
            or not isinstance(parsed.get("risk_alert"), str)
        ):
            raise ValueError("Gemini response did not match the executive insight schema")
        return parsed
    except Exception as exc:
        LOGGER.warning("Gemini insight generation failed; using calculated fallback: %s", exc)
        return fallback


def _payload(domain: str, df: pd.DataFrame, forecast, raw: dict, events: list[str], what_if: dict) -> dict:
    daily = forecast.daily_forecast
    points = []
    for row in daily.itertuples(index=False):
        item = {
            "date": str(row.date),
            "expected": float(row.expected),
            "lower": float(row.lower),
            "upper": float(row.upper),
        }
        if domain != "Inventory" and hasattr(row, "opening_stock"):
            item["opening_stock"] = float(row.opening_stock)
            item["expected_closing_stock"] = float(row.expected_closing_stock)
        points.append(item)
    if forecast.has_scenario and forecast.scenario_daily is not None:
        for item, scen in zip(points, forecast.scenario_daily["expected"].tolist()):
            item["scenario"] = float(scen)
    if domain == "Inventory" and raw.get("projected_inventory") is not None:
        projected = np.asarray(raw["projected_inventory"], dtype=float)
        current_stock_value = raw.get("current_inventory", 0)
        current_stock_available = bool(np.isfinite(current_stock_value))
        current_stock = float(current_stock_value) if current_stock_available else 0.0
        for index, item in enumerate(points):
            if not current_stock_available or not np.isfinite(projected[index]):
                continue
            item["opening_stock"] = current_stock if index == 0 else float(projected[index - 1])
            item["expected_closing_stock"] = float(projected[index])

    expected = np.array([p["expected"] for p in points], dtype=float)
    width = np.array([max(p["upper"] - p["lower"], 0) for p in points], dtype=float)
    rel = np.divide(width, np.maximum(expected, 1))
    confidence = float(np.clip(100 * (1 - np.nanmean(rel) / 2), 55, 98))
    total = float(forecast.total_demand)
    regions = [
        {"name": r["name"], "units": int(round(total * r["share"])), "share": r["share"]}
        for r in REGIONS
    ]
    baseline = float(np.sum(np.minimum(expected, np.median(expected))))
    cfg = SCENARIOS[domain]
    target_col = cfg.target_col
    series_col = cfg.series_col
    history = df[df[series_col].astype(str) == str(forecast.target_name)].copy()
    history[target_col] = pd.to_numeric(history[target_col], errors="coerce")
    history = history.dropna(subset=[target_col]).sort_values(cfg.date_col)
    baseline_total = float(history[target_col].tail(30).mean() * forecast.horizon_days) if not history.empty else 0.0
    compared_total = float(forecast.scenario_total) if forecast.has_scenario else total
    change_percent = (compared_total / baseline_total - 1) * 100 if baseline_total else 0.0
    peak_index = int(np.argmax(expected)) if len(expected) else 0
    peak_date = points[peak_index]["date"] if points else forecast.forecast_end_date
    active_signal_names = (
        "temperature_c", "footfall_index", "festival", "holiday", "promotion_active",
        "supplier_disruption", "plant_maintenance",
    )
    latest = history.iloc[-1] if not history.empty else pd.Series(dtype=object)
    active_signals = {
        name: (float(latest[name]) if name in latest.index and pd.notna(latest[name]) and isinstance(latest[name], (int, float, np.number)) else (latest[name] if name in latest.index and pd.notna(latest[name]) else None))
        for name in active_signal_names
    }
    inventory = forecast.inventory_metrics
    inventory_metrics = dict(inventory) if inventory else None
    risk_alert = (
        "Inventory coverage is not included in this forecast; confirm on-hand stock before committing buys."
        if domain != "Inventory"
        else "No modeled stockout or reorder threshold breach within the forecast horizon."
    )
    if inventory_metrics:
        raw_projection = np.asarray(raw.get("projected_inventory", []), dtype=float)
        safety_stock = float(inventory_metrics.get("safety_buffer_units", 0))
        valid_projection = np.isfinite(raw_projection)
        below_buffer = np.flatnonzero(valid_projection & (raw_projection < safety_stock))
        stockout = np.flatnonzero(valid_projection & (raw_projection < 0))
        raw_stock = raw.get("current_inventory", np.nan)
        stock_available = bool(np.isfinite(raw_stock))
        inventory_metrics.update({
            "projected_demand": total,
            "current_stock": float(raw_stock) if stock_available else None,
            "stock_available": stock_available,
            "inbound_receipts": float(np.nansum(raw.get("scheduled_receipts", []))),
            "reorder_date": points[int(below_buffer[0])]["date"] if len(below_buffer) and points else None,
            "stockout_date": points[int(stockout[0])]["date"] if len(stockout) and points else None,
            "minimum_projected_stock": float(np.nanmin(raw_projection[valid_projection])) if valid_projection.any() else None,
        })
        if not stock_available:
            risk_alert = "On-hand stock is not provided, so a stockout date cannot be estimated."
        elif inventory_metrics["stockout_date"]:
            risk_alert = f"Projected on-hand stock falls below zero on {inventory_metrics['stockout_date']}."
        elif inventory_metrics["reorder_date"]:
            risk_alert = f"Projected stock reaches the reorder buffer on {inventory_metrics['reorder_date']}."
    context = {
        "mode": domain,
        "target": forecast.target_name,
        "horizon_days": forecast.horizon_days,
        "unit": SCENARIOS[domain].unit,
        "historical_summary": {
            "rows": int(len(history)),
            "recent_daily_average": float(history[target_col].tail(30).mean()) if not history.empty else 0.0,
            "baseline_total": baseline_total,
        },
        "baseline_total": baseline_total,
        "forecast_total": total,
        "what_if_forecast_total": compared_total,
        "change_percent": change_percent,
        "peak_demand_date": peak_date,
        "peak_demand": float(expected[peak_index]) if len(expected) else 0.0,
        "active_signals": active_signals,
        "business_events": events,
        "what_if_modifiers": {
            "promotion_start_day": what_if.get("promo_start_day"),
            "promotion_end_day": what_if.get("promo_end_day"),
            "promotion_intensity": what_if.get("promo_intensity"),
            **what_if.get("modifiers", {}),
            "scenario_total": float(forecast.scenario_total) if forecast.has_scenario else None,
            "scenario_delta": float(forecast.scenario_difference) if forecast.has_scenario else None,
        },
        "risk_alert": risk_alert,
    }
    payload = {
        "company": SCENARIOS[domain].company,
        "domain": domain,
        "target": forecast.target_name,
        "unit": SCENARIOS[domain].unit,
        "horizon_days": forecast.horizon_days,
        "start": forecast.forecast_start_date,
        "end": forecast.forecast_end_date,
        "history": _history_tail(df, domain, forecast.target_name),
        "forecast": points,
        "kpis": {
            "expected": total,
            "average_daily": float(forecast.average_daily_demand),
            "best_case": float(daily["upper"].sum()),
            "conservative": float(daily["lower"].sum()),
            "scenario_total": float(forecast.scenario_total) if forecast.has_scenario else None,
            "scenario_difference": float(forecast.scenario_difference) if forecast.has_scenario else None,
            "confidence": round(confidence, 1),
        },
        "buildup": [
            {"label": "Baseline demand", "value": round(baseline)},
            {"label": "Seasonal and signal lift", "value": round(total - baseline)},
            {"label": "What-if uplift", "value": round(float(forecast.scenario_difference) if forecast.has_scenario else 0)},
            {"label": "Total AI forecast", "value": round(float(forecast.scenario_total) if forecast.has_scenario else total)},
        ],
        "regions": regions,
        "why": generate_evidence_why(forecast, 0.0, events),
        "action": generate_action(forecast),
        "inventory": inventory_metrics,
        "skus": series_options(df, domain),
    }
    payload["benchmark"] = {"baseline_total": baseline_total, "change_percent": change_percent}
    payload["insights"] = generate_gemini_insights(context)
    return payload


@asynccontextmanager
async def lifespan(_: FastAPI):
    global ENGINE
    device = _device()
    ENGINE = TimesFM3Engine(device=device, batch_size=1 if device == "cpu" else 8)
    yield
    ENGINE = None


app = FastAPI(title="Aura Fashion Demand Intelligence", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "TimesFM 3.0 Ready" if ENGINE is not None else "Loading", "model": "google/timesfm-3.0-pytorch"}


@app.get("/api/schema")
def schema():
    return SCHEMA


@app.get("/api/presets")
def presets():
    out = []
    for name in VISIBLE_SCENARIOS:
        cfg = SCENARIOS[name]
        df = load_csv(name)
        out.append(
            {
                "domain": name,
                "company": cfg.company,
                "unit": cfg.unit,
                "skus": series_options(df, name),
                "future_signals": [{"id": c, "label": cfg.signal_labels.get(c, c)} for c in cfg.future_signals],
                "historical_signals": [{"id": c, "label": cfg.signal_labels.get(c, c)} for c in cfg.past_only_signals],
            }
        )
    return {"company": "Aura Fashion", "domains": out, "schema": SCHEMA, "available_modes": ALL_MODES}


@app.post("/api/forecast")
def forecast(body: ForecastRequest):
    if body.domain not in VISIBLE_SCENARIOS:
        raise HTTPException(status_code=400, detail="Domain must be Sales, Revenue, or Inventory")
    if body.upload_name:
        uploaded = CUSTOM_DATASETS.get(body.upload_name)
        if uploaded is None:
            raise HTTPException(status_code=404, detail="Upload not found or reset")
        source_df, _, available_modes = uploaded
        if body.domain.lower() not in available_modes:
            raise HTTPException(status_code=400, detail=f"{body.domain} is not available in this uploaded CSV")
        df = _prepare_dataset(source_df, body.domain)
    else:
        df = _prepare_dataset(_default_dataset(), body.domain)
    target = body.target or series_options(df, body.domain)[0]
    cfg = SCENARIOS[body.domain]
    events = [cfg.signal_labels.get(c, c) for c in (body.known_future_signals or cfg.future_signals)]
    if body.promo_start_day is not None:
        events.append(f"Seasonal sale days {body.promo_start_day + 1}-{body.promo_end_day + 1} at {body.promo_intensity}x")
    try:
        result, raw = _run(
            body.domain,
            df,
            target,
            body.horizon_days,
            body.promo_start_day,
            body.promo_end_day,
            body.promo_intensity,
            body.known_future_signals,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _payload(
        body.domain,
        df,
        result,
        raw,
        events,
        {
            "promo_start_day": body.promo_start_day,
            "promo_end_day": body.promo_end_day,
            "promo_intensity": body.promo_intensity if body.promo_start_day is not None else None,
            "modifiers": body.what_if_modifiers,
        },
    )


@app.post("/api/upload")
async def upload(file: UploadFile = File(...)):
    raw = await file.read()
    if len(raw) > 200 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="CSV must be under 200MB")
    try:
        df, available_modes = _normalize_upload(raw)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    upload_name = uuid4().hex
    dataset_name = Path(file.filename or "upload.csv").name
    CUSTOM_DATASETS[upload_name] = (df, dataset_name, available_modes)
    product_col = "product_name" if "product_name" in df.columns else "component_id"
    products = sorted(value for value in df[product_col].dropna().astype(str).unique().tolist() if value)
    return {
        "status": "ok",
        "upload_name": upload_name,
        "dataset_name": dataset_name,
        "available_modes": available_modes,
        "products": products,
        "row_count": int(len(df)),
        "rows": int(len(df)),
        "skus": products,
    }


@app.post("/api/reset")
def reset():
    CUSTOM_DATASETS.clear()
    df = _prepare_dataset(_default_dataset(), "Sales")
    return {
        "status": "ok",
        "dataset_name": "Aura Fashion",
        "available_modes": ALL_MODES,
        "products": series_options(df, "Sales"),
        "row_count": int(len(df)),
    }
