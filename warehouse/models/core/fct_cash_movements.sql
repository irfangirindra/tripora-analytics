-- Keep the capture and the eventual return as separate signed movements.
with movements as (
    select capture_id, verified_at as "at", amount_idr, 'capture' as movement_type
    from {{ ref('stg_captures') }}
    union all
    select r.capture_id, t."at", -r.amount_idr, 'refund'
    from {{ ref('stg_refunds') }} r
    join {{ ref('stg_refund_transitions') }} t using (refund_id)
    where t.status = 'settled'
)
select m.*, c.attempt_id, a.booking_id, a.method
from movements m
join {{ ref('stg_captures') }} c using (capture_id)
join {{ ref('stg_payment_attempts') }} a using (attempt_id)
