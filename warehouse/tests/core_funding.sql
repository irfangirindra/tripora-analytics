select b.booking_id
from {{ ref('fct_bookings') }} b
left join {{ ref('fct_payment_attempts') }} p using (booking_id)
group by b.booking_id, b.funded_at
having coalesce(sum(p.funded_captures), 0) <> case when b.funded_at is null then 0 else 1 end
    or max(p.funded_at) is distinct from b.funded_at
