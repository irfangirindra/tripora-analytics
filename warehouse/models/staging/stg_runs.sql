select
    "seed",
    "start_at"::timestamptz as "start_at",
    "end_at"::timestamptz as "end_at",
    "cutoff"::timestamptz as "cutoff",
    "version"
from {{ source('hotels', 'runs') }}
