with bounds as (
    select timezone('Asia/Jakarta', start_at)::date as report_start,
           timezone('Asia/Jakarta', end_at)::date as report_end,
           timezone('Asia/Jakarta', cutoff)::date as cutoff_date
    from {{ ref('stg_runs') }}
),
calendar as (
    select unnest(generate_series(report_start, cutoff_date, interval '1 day'))::date as date_day,
           report_end
    from bounds
)
select date_day, date_day < report_end as is_reporting_day,
       date_trunc('week', date_day)::date as week_start,
       date_trunc('month', date_day)::date as month_start,
       isodow(date_day) as weekday_number, isodow(date_day) >= 6 as is_weekend
from calendar
