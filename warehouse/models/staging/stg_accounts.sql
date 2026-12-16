select
    "account_id",
    "profile_id",
    "verified_at"::timestamptz as "verified_at"
from {{ source('hotels', 'accounts') }}
