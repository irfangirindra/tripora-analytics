select
    "attempt_id",
    "booking_id",
    "session_id",
    "method",
    "started_at"::timestamptz as "started_at",
    "amount_idr",
    "currency",
    "outcome",
    "resolved_at"::timestamptz as "resolved_at"
from {{ source('hotels', 'payment_attempts') }}
