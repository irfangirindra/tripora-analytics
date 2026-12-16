select
    "review_id",
    "booking_id",
    "account_id",
    "rating",
    "submitted_at"::timestamptz as "submitted_at"
from {{ source('hotels', 'reviews') }}
