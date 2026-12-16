-- Aggregate independently at each metric's Jakarta anchor before joining the date spine.
-- Counts are additive. Recompute rates from pooled components for longer periods.
with dates as (
    select date_day as d
    from {{ ref('dim_date') }}
    where is_reporting_day
),
searches as (
    select cast(timezone('Asia/Jakarta', submitted_at) as date) as d,
           count(*) as successful_searches,
           countif(result_count = 0) as empty_searches,
           empty_searches / successful_searches as zero_result_rate
    from {{ ref('fct_searches') }}
    where error is null
    group by 1
),
auth as (
    select cast(timezone('Asia/Jakarta', requested_at) as date) as d,
           count(*) as login_requests,
           count(verified_at) as verified_logins,
           verified_logins / login_requests as login_success
    from {{ ref('int_login_flows') }}
    group by 1
),
funnel as (
    select cast(timezone('Asia/Jakarta', first_render_at) as date) as d,
           count(*) as rendered,
           count(booking_id) as submitted,
           count(funded_at) as funded,
           count(confirmed_at) as confirmed,
           submitted / rendered as submission_rate,
           confirmed / rendered as booking_conversion,
           count(distinct origin_session_id) as origin_sessions,
           count(distinct origin_session_id) filter (where confirmed_in_session) as converted_sessions,
           converted_sessions / origin_sessions as same_session_conversion
    from {{ ref('int_booking_journey') }}
    group by 1
),
payments as (
    select cast(timezone('Asia/Jakarta', started_at) as date) as d,
           count(*) as attempts,
           countif(decision = 'funded') as funded_attempts,
           funded_attempts / attempts as payment_success
    from {{ ref('fct_payment_attempts') }}
    group by 1
),
supply as (
    select cast(timezone('Asia/Jakarta', funded_at) as date) as d,
           count(*) as funded_orders,
           countif(status = 'fulfillment_failed') as supplier_failures,
           supplier_failures / funded_orders as fulfillment_failure_rate
    from {{ ref('fct_bookings') }}
    where funded_at is not null
    group by 1
),
sales as (
    select cast(timezone('Asia/Jakarta', confirmed_at) as date) as d,
           count(*) as confirmations,
           countif(checkout_type = 'guest') as guest_confirmations,
           countif(status = 'cancelled') as cancellations,
           sum(total_idr) as confirmed_gmv_idr,
           guest_confirmations / confirmations as guest_share,
           cancellations / confirmations as cancellation_rate
    from {{ ref('fct_bookings') }}
    where confirmed_at is not null
    group by 1
),
cash as (
    select cast(timezone('Asia/Jakarta', "at") as date) as d,
           sum(amount_idr) as net_cash_idr
    from {{ ref('fct_cash_movements') }}
    group by 1
),
feedback as (
    select cast(timezone('Asia/Jakarta', completed_at) as date) as d,
           count(*) as mature_stays,
           count(review_id) as reviewed_stays,
           reviewed_stays / mature_stays as review_coverage
    from {{ ref('fct_bookings') }}
    left join {{ ref('stg_reviews') }} using (booking_id)
    cross join {{ ref('stg_runs') }}
    where epoch(completed_at) + 14 * 86400 <= epoch(cutoff)
    group by 1
),
reminders as (
    select cast(timezone('Asia/Jakarta', s."at") as date) as d,
           count(*) as reminders_sent,
           count(m.event_id) as reminders_delivered,
           reminders_delivered / reminders_sent as reminder_delivery_rate
    from {{ ref('stg_messages') }} msg
    join {{ ref('stg_message_events') }} s using (message_id)
    left join {{ ref('stg_message_events') }} m
      on m.message_id = s.message_id and m.status = 'delivered'
    where msg.purpose = 'review' and s.status = 'sent'
    group by 1
)
select *
from dates
left join searches using (d)
left join auth using (d)
left join funnel using (d)
left join payments using (d)
left join supply using (d)
left join sales using (d)
left join cash using (d)
left join feedback using (d)
left join reminders using (d)
order by d
