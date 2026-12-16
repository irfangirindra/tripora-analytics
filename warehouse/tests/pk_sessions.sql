select "session_id" from {{ ref('stg_sessions') }} group by all having count(*) <> 1 or "session_id" is null
