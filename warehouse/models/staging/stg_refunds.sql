select
    "refund_id",
    "capture_id",
    "reason",
    "requested_at"::timestamptz as "requested_at",
    "amount_idr",
    "status"
from {{ source('hotels', 'refunds') }}
