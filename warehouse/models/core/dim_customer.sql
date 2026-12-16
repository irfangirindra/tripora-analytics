-- Current account linkage. Use registered_at to reconstruct past registration.
select u.profile_id, u.email_key, u.profile_creation_source, u.created_at,
       u.account_id, u.registered_at, u.is_registered, a.verified_at
from {{ ref('stg_users') }} u
left join {{ ref('stg_accounts') }} a on a.account_id = u.account_id and a.profile_id = u.profile_id
