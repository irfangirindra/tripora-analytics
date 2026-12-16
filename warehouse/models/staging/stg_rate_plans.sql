select
    "rate_plan_id",
    "room_type_id",
    "policy",
    "breakfast"
from {{ source('hotels', 'rate_plans') }}
