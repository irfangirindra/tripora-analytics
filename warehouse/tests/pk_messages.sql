select "message_id" from {{ ref('stg_messages') }} group by all having count(*) <> 1 or "message_id" is null
