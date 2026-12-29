
"""
Squad FAGGIN AI Service — Database Module.

Read-only access to Supabase PostgreSQL for AI insights.
All user-provided values are passed as SQL parameters.
"""

import os
import logging
import atexit
import threading

from pathlib import Path
from typing import Optional, Dict, Any, List

from dotenv import load_dotenv

# Load the AI service .env without overriding deployment environment variables.
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(ENV_FILE, override=False)

logger = logging.getLogger("squad-faggin-ai")

# Database configuration
DATABASE_URL: Optional[str] = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    logger.warning(
        "DATABASE_URL not set — AI service will operate in DB-fallback mode"
    )
else:
    logger.info("Database URL configured for AI service")


# Thread-safe PostgreSQL connection pool
_pool = None
_pool_lock = threading.Lock()


def _get_pool():
    """Create or return the shared thread-safe connection pool."""
    global _pool

    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL not configured")

    if _pool is None:
        with _pool_lock:
            if _pool is None:
                from psycopg2.pool import ThreadedConnectionPool

                _pool = ThreadedConnectionPool(
                    minconn=1,
                    maxconn=10,
                    dsn=DATABASE_URL,
                )

                logger.info("Database connection pool initialized")

    return _pool


def _execute_query(
    query: str,
    params: tuple = (),
    fetch_one: bool = False,
):
    """Execute a parameterized read-only query safely."""
    pool = _get_pool()
    conn = pool.getconn()

    try:
        if conn.closed:
            raise RuntimeError("Database connection is closed")

        # Enforce read-only transactions on this pooled connection.
        conn.set_session(
            readonly=True,
            autocommit=True,
        )

        with conn.cursor() as cur:
            cur.execute(query, params)

            if fetch_one:
                row = cur.fetchone()

                if row is None:
                    return None

                columns = [description[0] for description in cur.description]
                return dict(zip(columns, row))

            rows = cur.fetchall()
            columns = [description[0] for description in cur.description]

            return [
                dict(zip(columns, row))
                for row in rows
            ]

    finally:
        pool.putconn(conn, close=bool(conn.closed))


def _normalize_limit(limit: int, default: int = 10) -> int:
    """Validate and bound query limits."""
    value = int(limit)

    if value < 1:
        return default

    return min(value, 500)


# Analytics overview

def get_analytics_overview(
    business_id: str,
) -> Optional[Dict[str, Any]]:
    """Return analytics overview for one business."""
    if not DATABASE_URL:
        return None

    try:
        query = """
            SELECT *
            FROM v_analytics_overview
            WHERE business_id = %s
            LIMIT 1
        """

        return _execute_query(
            query,
            (business_id,),
            fetch_one=True,
        )

    except Exception:
        logger.exception("Failed to fetch analytics overview")
        return None


# Stock alerts

def get_stock_alerts(
    business_id: str,
    limit: int = 5,
) -> List[Dict[str, Any]]:
    """Return low/out-of-stock products for one business."""
    if not DATABASE_URL:
        return []

    try:
        safe_limit = _normalize_limit(limit, default=5)

        query = """
            SELECT *
            FROM v_stock_alerts
            WHERE business_id = %s
            ORDER BY quantity_on_hand ASC
            LIMIT %s
        """

        return _execute_query(
            query,
            (business_id, safe_limit),
        )

    except Exception:
        logger.exception("Failed to fetch stock alerts")
        return []


# Product stock

def get_product_stock(
    business_id: str,
) -> List[Dict[str, Any]]:
    """Return product stock status for one business."""
    if not DATABASE_URL:
        return []

    try:
        query = """
            SELECT *
            FROM v_product_stock
            WHERE business_id = %s
            ORDER BY product_name
        """

        return _execute_query(query, (business_id,))

    except Exception:
        logger.exception("Failed to fetch product stock")
        return []


# Restock recommendations

def get_restock_recommendations(
    business_id: str,
) -> List[Dict[str, Any]]:
    """Return restock recommendations for one business."""
    if not DATABASE_URL:
        return []

    try:
        query = """
            SELECT *
            FROM v_restock_recommendations
            WHERE business_id = %s
            ORDER BY days_of_cover_last_30d ASC NULLS FIRST
        """

        return _execute_query(query, (business_id,))

    except Exception:
        logger.exception("Failed to fetch restock recommendations")
        return []


# Top products

def get_top_products(
    business_id: str,
    limit: int = 10,
) -> List[Dict[str, Any]]:
    """Return top products by revenue for one business."""
    if not DATABASE_URL:
        return []

    try:
        safe_limit = _normalize_limit(limit)

        query = """
            SELECT *
            FROM v_top_products
            WHERE business_id = %s
            ORDER BY revenue_rank
            LIMIT %s
        """

        return _execute_query(
            query,
            (business_id, safe_limit),
        )

    except Exception:
        logger.exception("Failed to fetch top products")
        return []


# Daily sales trends

def get_daily_sales_trends(
    business_id: str,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Return daily sales trends within an optional date range."""
    if not DATABASE_URL:
        return []

    try:
        conditions = ["business_id = %s"]
        params = [business_id]

        if from_date:
            conditions.append("sale_date >= %s")
            params.append(from_date)

        if to_date:
            conditions.append("sale_date <= %s")
            params.append(to_date)

        query = f"""
            SELECT *
            FROM v_daily_sales_trends
            WHERE {" AND ".join(conditions)}
            ORDER BY sale_date
        """

        return _execute_query(query, tuple(params))

    except Exception:
        logger.exception("Failed to fetch daily sales trends")
        return []


# Product sales summary

def get_product_sales_summary(
    business_id: str,
    product_id: str,
) -> Optional[Dict[str, Any]]:
    """Return sales summary for a product within one business."""
    if not DATABASE_URL:
        return None

    try:
        query = """
            SELECT
                p.id AS product_id,
                p.name AS product_name,
                COALESCE(si_summary.total_quantity_sold, 0)
                    AS total_quantity_sold,
                COALESCE(si_summary.total_revenue, 0)
                    AS total_revenue,
                COALESCE(si_summary.total_cost, 0)
                    AS total_cost,
                COALESCE(si_summary.gross_profit, 0)
                    AS gross_profit,
                COALESCE(si_summary.transaction_count, 0)
                    AS transaction_count,
                COALESCE(si_summary.quantity_sold_last_30d, 0)
                    AS quantity_sold_last_30d,
                COALESCE(si_summary.revenue_last_30d, 0)
                    AS revenue_last_30d,

                CASE
                    WHEN si_summary.total_quantity_sold = 0
                        THEN 'no_sales'
                    WHEN vps.quantity_on_hand = 0
                        THEN 'out_of_stock'
                    WHEN si_summary.quantity_sold_last_30d / 30.0 >= 1
                        THEN 'fast'
                    WHEN si_summary.quantity_sold_last_30d > 0
                        THEN 'slow'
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

                    SUM(
                        CASE
                            WHEN s.sold_at >= NOW() - INTERVAL '30 days'
                            THEN si.quantity
                            ELSE 0
                        END
                    ) AS quantity_sold_last_30d,

                    SUM(
                        CASE
                            WHEN s.sold_at >= NOW() - INTERVAL '30 days'
                            THEN si.line_total
                            ELSE 0
                        END
                    ) AS revenue_last_30d

                FROM public.sale_items si
                JOIN public.sales s
                    ON s.id = si.sale_id

                WHERE si.product_id = p.id
                  AND s.business_id = %s

            ) si_summary ON TRUE

            JOIN public.v_product_stock vps
                ON vps.product_id = p.id

            WHERE p.business_id = %s
              AND p.id = %s

            LIMIT 1
        """

        return _execute_query(
            query,
            (business_id, business_id, product_id),
            fetch_one=True,
        )

    except Exception:
        logger.exception("Failed to fetch product sales summary")
        return None


# Connection pool cleanup

def _close_pool():
    """Close all pooled database connections."""
    global _pool

    if _pool is not None:
        try:
            _pool.closeall()
            logger.info("Database connection pool closed")
        except Exception:
            logger.exception("Failed to close database connection pool")


atexit.register(_close_pool)
