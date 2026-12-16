select
    "quote_id",
    "search_id",
    "rate_plan_id",
    "issued_at"::timestamptz as "issued_at",
    "expires_at"::timestamptz as "expires_at",
    "base_idr",
    "tax_idr",
    "fee_idr",
    "total_idr",
    "cancel_before"::timestamptz as "cancel_before"
from {{ source('hotels', 'quotes') }}
