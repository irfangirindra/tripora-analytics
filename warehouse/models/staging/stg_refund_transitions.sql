select
    "transition_id",
    "refund_id",
    "status",
    "at"::timestamptz as "at"
from {{ source('hotels', 'refund_transitions') }}
