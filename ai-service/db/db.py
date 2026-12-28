# Squad FAGGIN AI Service — Database Module (in db/ folder)
# Read-only connections to Supabase PostgreSQL for AI insights.
# Never writes; all queries are SELECT-only filtered by business_id.

import os
import logging
from typing import Optional, Dict, Any, List
from dotenv import load_dotenv

load_dotenv(".env", override=True)  # loaded from the ai-service folder

logger = logging.getLogger("squad-faggin-ai")

# ——— Database URL ————————————————————————————————————————
DATABASE_URL: Optional[str] = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    logger.warning("DATABASE_URL not set — AI service will operate in DB-fallback mode")
else:
    logger.info("Database URL configured for AI service")

# ——— Connection pool (thread-local, one connection per thread) ————————————————————————————————————————
_local = None


def _get_conn():
    """Get or create a thread-local database connection."""
    global _local
    if DATABASE_URL is None:
        raise RuntimeError("DATABASE_URL not configured")
    if _local is None:
        import psycopg2
        _local = psycopg2.connect(DATABASE_URL)
        _local.autocommit = True
        logger.debug("Opened new psycopg2 connection")
    return _local


def _close_conn():
    """Close the thread-local connection on cleanup."""
    global _local
    if _local is not None:
        _local.close()
        _local = None
        logger.debug("Closed psycopg2 connection")


# ——— Base query helper ————————————————————————————————————————

def _base_filter(business_id: str) -> str:
    """Return the SQL WHERE clause fragment that scopes all queries to one business."""
    return f"business_id = '{business_id}'"


# ——— Public: analytics overview (one-row KPI dashboard) ————————————————————————————————————————

def get_analytics_overview(business_id: str) -> Optional[Dict[str, Any]]:
    """Return the v_analytics_overview row for this business, or None if no data."""
    if not DATABASE_URL:
        return None
    try:
        conn = _get_conn()
        cur = conn.cursor()
        query = f"""
            SELECT * FROM v_analytics_overview
            WHERE {_base_filter(business_id)}
            LIMIT 1
        """
        cur.execute(query)
        row = cur.fetchone()
        if row is None:
            return None
        cols = [desc[0] for desc in cur.description]
        result = dict(zip(cols, row))
        return result
    except Exception as e:
        logger.error(f"Failed to fetch analytics overview: {e}")
        return None


# ——— Public: stock alerts (low/out-of-stock products) ————————————————————————————————————————

def get_stock_alerts(business_id: str, limit: int = 5) -> List[Dict[str, Any]]:
    """Return low/out-of-stock products for this business."""
    if not DATABASE_URL:
        return []
    try:
        conn = _get_conn()
        cur = conn.cursor()
        query = f"""
            SELECT * FROM v_stock_alerts
            WHERE {_base_filter(business_id)}
            ORDER BY quantity_on_hand ASC
            LIMIT {limit}
        """
        cur.execute(query)
        rows = cur.fetchall()
        cols = [desc[0] for desc in cur.description]
        result = [dict(zip(cols, row)) for row in rows]
        return result
    except Exception as e:
        logger.error(f"Failed to fetch stock alerts: {e}")
        return []


# ——— Public: product stock status ————————————————————————————————————————

def get_product_stock(business_id: str) -> List[Dict[str, Any]]:
    """Return product stock status for this business."""
    if not DATABASE_URL:
        return []
    try:
        conn = _get_conn()
        cur = conn.cursor()
        query = f"""
            SELECT * FROM v_product_stock
            WHERE {_base_filter(business_id)}
            ORDER BY product_name
        """
        cur.execute(query)
        rows = cur.fetchall()
        cols = [desc[0] for desc in cur.description]
        result = [dict(zip(cols, row)) for row in rows]
        return result
    except Exception as e:
        logger.error(f"Failed to fetch product stock: {e}")
        return []


# ——— Public: restock recommendations ————————————————————————————————————————

def get_restock_recommendations(business_id: str) -> List[Dict[str, Any]]:
    """Return restock recommendations for this business."""
    if not DATABASE_URL:
        return []
    try:
        conn = _get_conn()
        cur = conn.cursor()
        query = f"""
            SELECT * FROM v_restock_recommendations
            WHERE {_base_filter(business_id)}
            ORDER BY days_of_cover_last_30d ASC NULLS FIRST
        """
        cur.execute(query)
        rows = cur.fetchall()
        cols = [desc[0] for desc in cur.description]
        result = [dict(zip(cols, row)) for row in rows]
        return result
    except Exception as e:
        logger.error(f"Failed to fetch restock recommendations: {e}")
        return []


# ——— Public: top products by revenue ————————————————————————————————————————

def get_top_products(business_id: str, limit: int = 10) -> List[Dict[str, Any]]:
    """Return top products by total revenue for this business."""
    if not DATABASE_URL:
        return []
    try:
        conn = _get_conn()
        cur = conn.cursor()
        query = f"""
            SELECT * FROM v_top_products
            WHERE {_base_filter(business_id)}
            ORDER BY revenue_rank
            LIMIT {limit}
        """
        cur.execute(query)
        rows = cur.fetchall()
        cols = [desc[0] for desc in cur.description]
        result = [dict(zip(cols, row)) for row in rows]
        return result
    except Exception as e:
        logger.error(f"Failed to fetch top products: {e}")
        return []


# ——— Public: daily sales trends ————————————————————————————————————————

def get_daily_sales_trends(
    business_id: str,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Return daily sales trends for this business, optionally filtered by date range."""
    if not DATABASE_URL:
        return []
    try:
        conn = _get_conn()
        cur = conn.cursor()
        base = f"WHERE {_base_filter(business_id)}"
        if from_date:
            base += f" AND sale_date >= '{from_date}'"
        if to_date:
            base += f" AND sale_date <= '{to_date}'"
        query = f"""
            SELECT * FROM v_daily_sales_trends
            {base}
            ORDER BY sale_date
        """
        cur.execute(query)
        rows = cur.fetchall()
        cols = [desc[0] for desc in cur.description]
        result = [dict(zip(cols, row)) for row in rows]
        return result
    except Exception as e:
        logger.error(f"Failed to fetch daily sales trends: {e}")
        return []


# ——— Public: product sales summary ————————————————————————————————————————

def get_product_sales_summary(business_id: str, product_id: str) -> Optional[Dict[str, Any]]:
    """Return sales summary for a specific product within a business."""
    if not DATABASE_URL:
        return None
    try:
        conn = _get_conn()
        cur = conn.cursor()
        query = f"""
            SELECT
                p.id AS product_id,
                p.name AS product_name,
                COALESCE(SI.total_quantity_sold, 0) AS total_quantity_sold,
                COALESCE(SI.total_revenue, 0) AS total_revenue,
                COALESCE(SI.total_cost, 0) AS total_cost,
                COALESCE(SI.gross_profit, 0) AS gross_profit,
                COALESCE(SI.transaction_count, 0) AS transaction_count,
                COALESCE(SI.quantity_sold_last_30d, 0) AS quantity_sold_last_30d,
                COALESCE(SI.revenue_last_30d, 0) AS revenue_last_30d,
                CASE WHEN SI.total_quantity_sold = 0 THEN 'no_sales'
                     WHEN vps.quantity_on_hand = 0 THEN 'out_of_stock'
                     WHEN SI.quantity_sold_last_30d / 30.0 >= 1 THEN 'fast'
                     WHEN SI.quantity_sold_last_30d > 0 THEN 'slow'
                     ELSE 'no_recent_sales'
                END AS velocity_class_heuristic
            FROM public.products p
            LEFT JOIN LATERAL (
                SELECT
                    SUM(si.quantity) AS total_quantity_sold,
                    SUM(si.line_total) AS total_revenue,
                    SUM(si.line_cost) AS total_cost,
                    SUM(si.line_total - si.line_cost) AS gross_profit,
                    COUNT(DISTINCT si.sale_id) AS transaction_count,
                    SUM(CASE WHEN s.sold_at >= NOW() - INTERVAL '30 days' THEN si.quantity ELSE 0 END) AS quantity_sold_last_30d,
                    SUM(CASE WHEN s.sold_at >= NOW() - INTERVAL '30 days' THEN si.line_total ELSE 0 END) AS revenue_last_30d
                FROM public.sale_items si
                JOIN public.sales s ON s.id = si.sale_id
                WHERE si.product_id = p.id AND s.business_id = {business_id}
            ) SI ON TRUE
            JOIN public.v_product_stock vps ON vps.product_id = p.id
            WHERE p.business_id = {business_id} AND p.id = '{product_id}'
        """
        cur.execute(query)
        row = cur.fetchone()
        if row is None:
            return None
        cols = [desc[0] for desc in cur.description]
        return dict(zip(cols, row))
    except Exception as e:
        logger.error(f"Failed to fetch product sales summary: {e}")
        return None


# ——— Cleanup on module exit ————————————————————————————————————————

import atexit

atexit.register(_close_conn)