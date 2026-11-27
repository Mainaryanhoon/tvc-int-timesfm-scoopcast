import asyncio
from io import BytesIO
import unittest
from unittest.mock import patch

from fastapi import UploadFile
import pandas as pd

from backend import main
from data.data_manager import aggregate_for_series
from data.data_manager import series_options


def csv_rows(columns: str, rows: list[str]) -> bytes:
    return ("\n".join([columns, *rows])).encode()


class UploadNormalizationTests(unittest.TestCase):
    def test_upload_endpoint_returns_single_file_mode_metadata(self):
        rows = [f"2025-01-{day:02d},Aura Coat,{day}" for day in range(1, 31)]
        file = UploadFile(
            filename="aura.csv",
            file=BytesIO(csv_rows("date,product_name,units_sold", rows)),
        )

        response = asyncio.run(main.upload(file))

        self.assertEqual(response["status"], "ok")
        self.assertEqual(response["dataset_name"], "aura.csv")
        self.assertEqual(response["available_modes"], ["sales", "inventory"])
        self.assertEqual(response["row_count"], 30)
        main.CUSTOM_DATASETS.pop(response["upload_name"])

    def test_unified_csv_detects_modes_and_normalizes_style_keys(self):
        rows = [
            f"2025-01-{day:02d},Aura Coat,{day},120,{day},24"
            for day in range(1, 31)
        ]
        df, modes = main._normalize_upload(
            csv_rows(
                "date,product_name,units_sold,revenue,component_demand,current_inventory",
                rows,
            )
        )

        self.assertEqual(modes, ["sales", "revenue", "inventory"])
        self.assertEqual(df["component_id"].iloc[0], "Aura Coat")
        self.assertEqual(main._prepare_dataset(df, "Inventory")["component_demand"].notna().sum(), 30)

    def test_inventory_only_csv_derives_demand_from_on_hand_stock(self):
        rows = [
            f"2025-01-{day:02d},Aura Coat,{1000 - day}"
            for day in range(1, 31)
        ]
        df, modes = main._normalize_upload(
            csv_rows("date,component_id,current_inventory", rows)
        )
        inventory = main._prepare_dataset(df, "Inventory")

        self.assertEqual(modes, ["inventory"])
        self.assertEqual(inventory["product_name"].iloc[0], "Aura Coat")
        self.assertEqual(inventory["component_demand"].notna().sum(), 29)

    def test_sales_requires_thirty_numeric_rows(self):
        rows = [f"2025-01-{day:02d},Aura Coat,12" for day in range(1, 30)]
        _, modes = main._normalize_upload(
            csv_rows("date,product_name,units_sold", rows)
        )

        self.assertNotIn("sales", modes)
        self.assertIn("inventory", modes)

    def test_reset_clears_custom_data_and_returns_aura_modes(self):
        main.CUSTOM_DATASETS["temporary"] = (pd.DataFrame(), "temporary.csv", ["sales"])

        response = main.reset()

        self.assertEqual(main.CUSTOM_DATASETS, {})
        self.assertEqual(response["dataset_name"], "Aura Fashion")
        self.assertEqual(response["available_modes"], ["sales", "revenue", "inventory"])

    def test_aura_default_merge_preserves_inventory_stock(self):
        combined = main._default_dataset()
        inventory = main._prepare_dataset(combined, "Inventory")
        style = series_options(inventory, "Inventory")[0]
        history = aggregate_for_series(inventory, "Inventory", style)

        self.assertIn("units_sold", combined.columns)
        self.assertIn("component_demand", combined.columns)
        self.assertIn("current_inventory", history.columns)
        self.assertTrue(history["current_inventory"].notna().any())


class ExecutiveInsightTests(unittest.TestCase):
    def test_missing_api_key_returns_forecast_grounded_insights(self):
        context = {
            "target": "Aura Coat",
            "forecast_total": 2400,
            "baseline_total": 2000,
            "change_percent": 20.0,
            "horizon_days": 30,
            "unit": "units",
            "peak_demand_date": "2025-02-04",
            "peak_demand": 110,
            "risk_alert": "Reorder stock before 2025-02-04.",
        }

        with patch.object(main, "GEMINI_API_KEY", None):
            insights = main.generate_gemini_insights(context)

        self.assertIn("2,400", insights["headline"])
        self.assertEqual(len(insights["recommended_actions"]), 3)
        self.assertEqual(insights["risk_alert"], context["risk_alert"])


if __name__ == "__main__":
    unittest.main()
