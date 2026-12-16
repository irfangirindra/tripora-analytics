-- Collapse charges to an attempt before calculating success or retry counts.
with charges as (
    select attempt_id, count(*) as captures,
           count(*) filter (decision = 'funded') as funded_captures,
           sum(amount_idr) as captured_idr,
           first(decision order by (decision = 'funded') desc, verified_at, capture_id) as decision,
           min(verified_at) filter (decision = 'funded') as funded_at
    from {{ ref('stg_captures') }}
    group by attempt_id
)
select a.*, c.decision, c.funded_at, coalesce(c.captures, 0) as captures,
       coalesce(c.funded_captures, 0) as funded_captures, coalesce(c.captured_idr, 0) as captured_idr,
       row_number() over (partition by a.booking_id order by a.started_at, a.attempt_id) as attempt_number
from {{ ref('stg_payment_attempts') }} a
left join charges c using (attempt_id)
