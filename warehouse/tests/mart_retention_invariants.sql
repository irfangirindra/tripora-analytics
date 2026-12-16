with expected as (
    select count(distinct profile_id) as n
    from {{ ref('fct_bookings') }}
    cross join {{ ref('stg_runs') }}
    where confirmed_at >= start_at and confirmed_at < end_at
)
select cohort
from {{ ref('mart_customer_retention') }}
cross join {{ ref('stg_runs') }}
where same_month_repeat > profiles or m1 > profiles or m2 > profiles
   or repeat30 > mature30 or mature30 > profiles
   or pct30 is distinct from round(100.0 * repeat30 / nullif(mature30, 0), 2)
   or (m1 is null) <> (cast(cohort || '-01' as date) + interval 2 month > timezone('Asia/Jakarta', end_at))
   or (m2 is null) <> (cast(cohort || '-01' as date) + interval 3 month > timezone('Asia/Jakarta', end_at))
union all
select 'profile total'
from expected
where n <> (select coalesce(sum(profiles), 0) from {{ ref('mart_customer_retention') }})
