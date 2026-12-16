select
    "event_id",
    "message_id",
    "status",
    "at"::timestamptz as "at"
from {{ source('hotels', 'message_events') }}
