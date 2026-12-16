select
    "transition_id",
    "booking_id",
    "prior",
    "status",
    "reason",
    "effective_at"::timestamptz as "effective_at",
    "ingested_at"::timestamptz as "ingested_at"
from {{ source('hotels', 'booking_transitions') }}
