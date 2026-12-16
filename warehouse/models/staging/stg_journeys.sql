select
    "journey_id",
    "origin_session_id",
    "first_render_at"::timestamptz as "first_render_at"
from {{ source('hotels', 'journeys') }}
