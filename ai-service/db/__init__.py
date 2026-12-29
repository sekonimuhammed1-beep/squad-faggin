
# Squad FAGGIN AI Service — Database Package
# Read-only database module for AI insights.

from .db import (
    get_analytics_overview,
    get_stock_alerts,
    get_product_stock,
    get_restock_recommendations,
    get_top_products,
    get_daily_sales_trends,
    get_product_sales_summary,
)

__all__ = [
    "get_analytics_overview",
    "get_stock_alerts",
    "get_product_stock",
    "get_restock_recommendations",
    "get_top_products",
    "get_daily_sales_trends",
    "get_product_sales_summary",
]
