select
    "voucher_id",
    "booking_id",
    "issued_at"::timestamptz as "issued_at",
    "voided_at"::timestamptz as "voided_at"
from {{ source('hotels', 'vouchers') }}
