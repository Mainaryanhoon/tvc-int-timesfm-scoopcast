"""Aura Fashion demo data. Column names match the existing TimesFM loaders."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
import pandas as pd

DATA_DIR = Path(__file__).resolve().parent
RNG = np.random.default_rng(23)

SKUS = [
    {"name": "Cashmere Trench Coat", "id": "AF-OW-1042", "category": "Outerwear", "price": 428, "base": 42, "winter": 0.85, "lead": 21},
    {"name": "Selvedge Denim Jacket", "id": "AF-DN-3062", "category": "Denim", "price": 198, "base": 55, "winter": 0.15, "lead": 18},
    {"name": "Merino Knit Sweater", "id": "AF-KN-2210", "category": "Knitwear", "price": 168, "base": 70, "winter": 0.7, "lead": 14},
    {"name": "Silk Midi Dress", "id": "AF-DR-4410", "category": "Dresses", "price": 248, "base": 36, "winter": -0.25, "lead": 16},
    {"name": "Studio Seamless Legging", "id": "AF-AC-4188", "category": "Activewear", "price": 98, "base": 80, "winter": -0.05, "lead": 10},
    {"name": "Suede Chelsea Boot", "id": "AF-FW-5077", "category": "Footwear", "price": 268, "base": 28, "winter": 0.45, "lead": 24},
]

START = pd.Timestamp("2025-01-01")
DAYS = 420


def _season(day: pd.Timestamp) -> float:
    # Northern-hemisphere retail: peak late fall / holiday, soft late summer.
    angle = 2 * math.pi * (day.dayofyear - 320) / 365.25
    return math.cos(angle)


def build() -> tuple[pd.DataFrame, pd.DataFrame]:
    dates = pd.date_range(START, periods=DAYS, freq="D")
    sales_rows = []
    inv_rows = []
    stock = {sku["id"]: int(sku["base"] * 40) for sku in SKUS}

    for sku in SKUS:
        for i, day in enumerate(dates):
            dow = day.dayofweek
            weekend = 1.18 if dow >= 5 else 1.0
            holiday = int(day.month == 1 and day.day == 1 or (day.month == 12 and day.day in (24, 25, 26, 31)) or (day.month == 11 and day.day >= 27))
            festival = int((day.month == 2 and 10 <= day.day <= 18) or (day.month == 9 and 8 <= day.day <= 16))
            # Black Friday week and end-of-season sale.
            promo = 1.0
            if day.month == 11 and 24 <= day.day <= 30:
                promo = 1.8
            elif day.month in (1, 7) and day.day <= 14:
                promo = 1.45
            temp = 14 + 12 * math.sin(2 * math.pi * (day.dayofyear - 100) / 365.25) + RNG.normal(0, 1.2)
            footfall = 70 + 25 * _season(day) + (12 if weekend > 1 else 0) + (18 if promo > 1 else 0) + RNG.normal(0, 3)
            footfall = float(np.clip(footfall, 20, 140))
            seasonal = 1 + sku["winter"] * _season(day)
            noise = float(RNG.normal(1, 0.06))
            units = sku["base"] * seasonal * weekend * promo * (1.12 if holiday else 1) * (1.2 if festival else 1) * noise
            units = max(0, int(round(units)))
            # Occasional missing target so the loader's NaN handling is exercised, never on the last 60 days.
            if i < DAYS - 60 and RNG.random() < 0.004:
                units_out = np.nan
                revenue_out = np.nan
            else:
                units_out = units
                revenue_out = round(units * sku["price"] * (0.82 if promo > 1.2 else 1.0), 2)
            sales_rows.append(
                {
                    "date": day.strftime("%Y-%m-%d"),
                    "product_name": sku["name"],
                    "category": sku["category"],
                    "sku_id": sku["id"],
                    "region": "All",
                    "units_sold": units_out,
                    "revenue": revenue_out,
                    "temperature_c": round(temp, 1),
                    "footfall_index": round(footfall, 1),
                    "festival": festival,
                    "holiday": holiday,
                    "promotion_active": promo if promo > 1 else 0,
                }
            )
            receipts = int(sku["base"] * 7) if dow == 1 else 0
            if day.month == 10 and day.day == 6:
                receipts += int(sku["base"] * 20)
            demand = 0 if pd.isna(units_out) else int(units_out)
            stock[sku["id"]] = max(0, stock[sku["id"]] - demand + receipts)
            disruption = int(day.month == 3 and 3 <= day.day <= 9 and sku["category"] in {"Outerwear", "Knitwear"})
            dc_blackout = int(day.month == 8 and day.day in (12, 13))
            inv_rows.append(
                {
                    "date": day.strftime("%Y-%m-%d"),
                    "component_id": sku["name"],
                    "sku_id": sku["id"],
                    "category": sku["category"],
                    "component_demand": demand,
                    "current_inventory": stock[sku["id"]],
                    "supplier_lead_time_days": sku["lead"] + (6 if disruption else 0),
                    "supplier_disruption": disruption,
                    "planned_production_units": int(sku["base"] * (8 if _season(day) > 0.4 else 5)),
                    "scheduled_receipts": receipts,
                    "plant_maintenance": dc_blackout,
                    "festival": festival,
                }
            )

    sales = pd.DataFrame(sales_rows)
    inventory = pd.DataFrame(inv_rows)
    # One duplicated date on a single SKU to prove the aggregator collapses it.
    extra = sales[(sales.product_name == "Merino Knit Sweater") & (sales.date == "2025-06-15")].copy()
    if not extra.empty:
        extra.loc[:, "units_sold"] = 4
        extra.loc[:, "revenue"] = 4 * 168
        sales = pd.concat([sales, extra], ignore_index=True)
    sales.to_csv(DATA_DIR / "aura_apparel_sales_v1.csv", index=False)
    inventory.to_csv(DATA_DIR / "aura_apparel_inventory_v1.csv", index=False)
    return sales, inventory


if __name__ == "__main__":
    sales, inventory = build()
    print(f"sales {len(sales)} inventory {len(inventory)}")
