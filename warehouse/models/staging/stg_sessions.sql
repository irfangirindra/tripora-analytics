select
    "session_id",
    "anonymous_id",
    "device_id",
    "account_id",
    "platform",
    "version",
    "channel",
    "first_at"::timestamptz as "first_at",
    "last_at"::timestamptz as "last_at"
from {{ source('hotels', 'sessions') }}
