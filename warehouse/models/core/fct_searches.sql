select q.*, q.departure - q.arrival as nights, q.parent_search_id is not null as is_revision,
       s.platform, s.version, s.channel
from {{ ref('stg_searches') }} q
left join {{ ref('stg_sessions') }} s using (session_id)
