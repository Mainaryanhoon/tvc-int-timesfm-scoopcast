# Aura Fashion dataset contract

The forecast engine reads whatever columns it recognizes. These fields must be present or the run stops with a clear error. Everything else is optional context.

## Sales and revenue — `aura_apparel_sales_v1.csv`

| Column | Required | Meaning |
| --- | --- | --- |
| `date` | Yes | One calendar day, parseable (`YYYY-MM-DD`) |
| `product_name` | Yes | Apparel style, for example `Cashmere Trench Coat` |
| `units_sold` | Yes for Sales | Daily units |
| `revenue` | Yes for Revenue | Daily revenue in the same currency as your plan |
| `temperature_c` | No | Weather index |
| `footfall_index` | No | Store traffic index |
| `festival` | No | `1` on runway or influencer drop days |
| `holiday` | No | `1` on holiday trading days |
| `promotion_active` | No | `0` off, above `1` is sale intensity used by the what-if planner |
| `category`, `sku_id` | No | Kept for merchandising context; the model keys off `product_name` |

Rules the loader already enforces:

- At least 30 rows with a numeric target after dates are parsed.
- Duplicate dates for the same product are summed.
- Gaps in the target are dropped. Missing optional signals become `0`, except temperature and footfall, which repeat that weekday’s median.
- Do not send a header-only file or a target column full of text.

## Inventory — `aura_apparel_inventory_v1.csv`

| Column | Required | Meaning |
| --- | --- | --- |
| `date` | Yes | Calendar day |
| `component_id` | Yes | Style name (same grain as a SKU) |
| `component_demand` | Yes | Units demanded that day |
| `current_inventory` | No | On-hand units. The latest value starts the forward stock roll |
| `supplier_lead_time_days` | No | Historical replenishment lead time |
| `supplier_disruption` | No | `1` on mill or freight disruption days |
| `planned_production_units` | No | Known future replenishment plan |
| `scheduled_receipts` | No | Units already inbound |
| `plant_maintenance` | No | `1` on distribution-center blackout days |
| `festival` | No | Campaign days that pull demand forward |

Demo company is **Aura Fashion**. If no file is uploaded, these two CSVs are the dataset.
