select "transition_id" from {{ ref('stg_refund_transitions') }} group by all having count(*) <> 1 or "transition_id" is null
