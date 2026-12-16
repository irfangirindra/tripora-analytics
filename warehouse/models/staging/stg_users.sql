select
    "profile_id",
    "email_key",
    "profile_creation_source",
    "created_at"::timestamptz as "created_at",
    "account_id",
    "registered_at"::timestamptz as "registered_at",
    "is_registered"
from {{ source('hotels', 'users') }}
