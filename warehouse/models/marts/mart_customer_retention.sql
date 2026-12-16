-- Limit new purchasing activity to the reporting window. Follow-up only matures old orders.
with purchases as (
    select profile_id, confirmed_at, end_at,
           cast(date_trunc('month', timezone('Asia/Jakarta', confirmed_at)) as date) as sale_month,
           row_number() over (partition by profile_id order by confirmed_at, booking_id) as seq
    from {{ ref('fct_bookings') }}
    cross join {{ ref('stg_runs') }}
    where confirmed_at >= start_at and confirmed_at < end_at
),
profiles as (
    select a.profile_id, a.sale_month as first_month,
           timezone('Asia/Jakarta', a.end_at) as observation_end,
           epoch(a.confirmed_at) + 30 * 86400 <= epoch(a.end_at) as mature,
           bool_or(b.sale_month = a.sale_month and b.seq > 1) as repeated,
           bool_or(b.sale_month = a.sale_month + interval 1 month) as in_m1,
           bool_or(b.sale_month = a.sale_month + interval 2 month) as in_m2,
           bool_or(b.seq > 1 and epoch(b.confirmed_at) < epoch(a.confirmed_at) + 30 * 86400) as within30
    from purchases a
    join purchases b using (profile_id)
    where a.seq = 1
    group by a.profile_id, a.sale_month, a.end_at, a.confirmed_at
)
select strftime(first_month, '%Y-%m') as cohort,
       count(*) as profiles,
       countif(repeated) as same_month_repeat,
       case when first_month + interval 2 month <= observation_end then countif(in_m1) end as m1,
       case when first_month + interval 3 month <= observation_end then countif(in_m2) end as m2,
       countif(mature) as mature30,
       countif(mature and within30) as repeat30,
       round(100.0 * repeat30 / nullif(mature30, 0), 2) as pct30
from profiles
group by first_month, observation_end
order by cohort
