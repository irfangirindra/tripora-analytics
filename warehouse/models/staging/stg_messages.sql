select
    "message_id",
    "booking_id",
    "purpose",
    "channel",
    "queued_at"::timestamptz as "queued_at"
from {{ source('hotels', 'messages') }}
