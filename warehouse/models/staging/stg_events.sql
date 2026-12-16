select
    "event_id",
    "source",
    "name",
    "occurred_at"::timestamptz as "occurred_at",
    "ingested_at"::timestamptz as "ingested_at",
    "anonymous_id",
    "session_id",
    "account_id",
    "platform",
    "version",
    "channel",
    "business_unit",
    "journey_id",
    "booking_id",
    "context"
from {{ source('hotels', 'events') }}
