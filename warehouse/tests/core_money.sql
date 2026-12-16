with by_charge as (
    select capture_id, count(*) filter (movement_type = 'capture') as charges,
           count(*) filter (movement_type = 'refund') as refunds,
           sum(amount_idr) as net
    from {{ ref('fct_cash_movements') }}
    group by capture_id
)
select c.capture_id
from {{ ref('stg_captures') }} c
left join by_charge using (capture_id)
left join {{ ref('fct_payment_attempts') }} a using (attempt_id)
left join {{ ref('fct_bookings') }} b using (booking_id)
where charges is distinct from 1 or refunds > 1 or b.booking_id is null
   or net <> case when c.decision = 'funded' and b.confirmed_at is not null
                           and b.cancelled_at is null then b.total_idr else 0 end
