select
    "capture_id",
    "attempt_id",
    "provider_capture_id",
    "verified_at"::timestamptz as "verified_at",
    "amount_idr",
    "currency",
    "decision"
from {{ source('hotels', 'captures') }}
