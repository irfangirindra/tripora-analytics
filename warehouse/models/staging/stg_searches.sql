select
    "search_id",
    "parent_search_id",
    "session_id",
    "submitted_at"::timestamptz as "submitted_at",
    "city",
    "arrival"::date as "arrival",
    "departure"::date as "departure",
    "adults",
    "preferred_policy",
    "result_count",
    "error"
from {{ source('hotels', 'searches') }}
