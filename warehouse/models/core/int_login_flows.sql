with auth as (
    select json_extract_string(context, '$.flow_id') as flow_id, journey_id, session_id,
           json_extract_string(context, '$.provider') as provider, name, occurred_at,
           json_extract_string(context, '$.reason') as rejection_reason
    from {{ ref('stg_events') }}
    where name in ('otp_requested', 'otp_delivered', 'login_verified', 'otp_rejected')
)
select flow_id, journey_id, session_id, provider,
       min(occurred_at) filter (name = 'otp_requested') as requested_at,
       min(occurred_at) filter (name = 'otp_delivered') as delivered_at,
       max(occurred_at) filter (name = 'login_verified') as verified_at,
       max(rejection_reason) filter (name = 'otp_rejected') as rejection
from auth
group by flow_id, journey_id, session_id, provider
