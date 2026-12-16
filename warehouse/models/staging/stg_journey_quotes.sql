select
    "journey_id",
    "quote_id",
    "attached_at"::timestamptz as "attached_at"
from {{ source('hotels', 'journey_quotes') }}
