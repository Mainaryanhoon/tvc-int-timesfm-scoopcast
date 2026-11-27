from dataclasses import dataclass, field
from typing import Dict, List

# Product surfaces only these scenario tabs in the UI (Viewership remains in SCENARIOS for later).
VISIBLE_SCENARIOS: tuple[str, ...] = ("Sales", "Revenue", "Inventory")

@dataclass(frozen=True)
class ScenarioConfig:
    name: str
    company: str
    file: str
    date_col: str
    target_col: str
    series_col: str
    unit: str
    horizon_default: int
    past_only_signals: List[str] = field(default_factory=list)
    future_signals: List[str] = field(default_factory=list)
    signal_labels: Dict[str, str] = field(default_factory=dict)

SCENARIOS = {
    "Sales": ScenarioConfig(
        name="Sales", company="Aura Fashion", file="aura_apparel_sales_v1.csv",
        date_col="date", target_col="units_sold", series_col="product_name", unit="units", horizon_default=50,
        past_only_signals=[],
        future_signals=["temperature_c", "footfall_index", "festival", "holiday", "promotion_active"],
        signal_labels={
            "temperature_c": "Weather / Temp Index",
            "footfall_index": "Store Footfall",
            "festival": "Runway / Influencer Drop",
            "holiday": "Holiday Calendar",
            "promotion_active": "Seasonal Sale",
        },
    ),
    "Revenue": ScenarioConfig(
        name="Revenue", company="Aura Fashion", file="aura_apparel_sales_v1.csv",
        date_col="date", target_col="revenue", series_col="product_name", unit="USD", horizon_default=50,
        past_only_signals=[],
        future_signals=["temperature_c", "footfall_index", "festival", "holiday", "promotion_active"],
        signal_labels={
            "temperature_c": "Weather / Temp Index",
            "footfall_index": "Store Footfall",
            "festival": "Runway / Influencer Drop",
            "holiday": "Holiday Calendar",
            "promotion_active": "Seasonal Sale",
        },
    ),
    "Inventory": ScenarioConfig(
        name="Inventory", company="Aura Fashion", file="aura_apparel_inventory_v1.csv",
        date_col="date", target_col="component_demand", series_col="component_id", unit="units", horizon_default=50,
        past_only_signals=["supplier_lead_time_days", "supplier_disruption"],
        future_signals=["planned_production_units", "scheduled_receipts", "plant_maintenance", "festival"],
        signal_labels={
            "planned_production_units": "Planned Replenishment",
            "scheduled_receipts": "Inbound Receipts",
            "plant_maintenance": "DC Blackout",
            "festival": "Runway / Influencer Drop",
            "supplier_lead_time_days": "Supplier Lead Time",
            "supplier_disruption": "Mill Disruption",
        },
    ),
    "Viewership": ScenarioConfig(
        name="Viewership", company="StreamPulse", file="ott_viewership_v1.csv",
        date_col="date", target_col="watch_hours", series_col="content_id", unit="hours", horizon_default=30,
        past_only_signals=["competitor_major_release"],
        future_signals=["release_active", "marketing_campaign", "festival", "holiday"],
        signal_labels={"release_active": "Release Schedule", "marketing_campaign": "Marketing Campaign", "festival": "Festival", "holiday": "Holiday", "competitor_major_release": "Competitor Release"},
    ),
}

CHECKPOINT = "google/timesfm-3.0-pytorch"
QUANTILE_LEVELS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]