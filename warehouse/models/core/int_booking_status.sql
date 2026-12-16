-- Pivot first milestones before joining any one-to-many payment or stay records.
select booking_id,
       min(effective_at) filter (status = 'confirming') as funded_at,
       min(effective_at) filter (status = 'confirmed') as confirmed_at,
       first(ingested_at order by effective_at, transition_id) filter (status = 'confirmed') as confirmation_ingested_at,
       min(effective_at) filter (status = 'cancelled') as cancelled_at,
       min(effective_at) filter (status = 'expired') as expired_at,
       min(effective_at) filter (status = 'fulfillment_failed') as fulfillment_failed_at,
       min(effective_at) filter (status = 'checked_in') as checked_in_at,
       min(effective_at) filter (status = 'completed') as completed_at,
       min(effective_at) filter (status = 'no_show') as no_show_at
from {{ ref('stg_booking_transitions') }}
group by booking_id
