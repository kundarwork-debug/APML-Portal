-- Keep the public AI directory index aligned with Firebase Realtime Database.
-- Firebase Functions call the event-aware RPC below using the Supabase service role.

create table if not exists ai_private.firebase_directory_sync_state (
  directory text primary key
    check (directory in ('directory', 'field_officers')),
  last_event_time timestamptz not null default '-infinity'::timestamptz,
  last_event_id text not null default '',
  updated_at timestamptz not null default now()
);

alter table ai_private.firebase_directory_sync_state enable row level security;
revoke all on table ai_private.firebase_directory_sync_state from public, anon, authenticated;
grant all on table ai_private.firebase_directory_sync_state to service_role;

-- Keep soft-deleted contacts out of the public AI knowledge index.
create or replace function public.ai_sync_portal_directory(
  p_directory text,
  p_records jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_source_key text;
  v_source_type text;
  v_title text;
  v_path text;
  v_visible_records jsonb;
  v_count integer;
  v_chunks integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_directory not in ('directory', 'field_officers') then
    raise exception 'Unsupported Firebase directory';
  end if;
  if jsonb_typeof(coalesce(p_records, '[]'::jsonb)) <> 'array' then
    raise exception 'Records must be a JSON array';
  end if;
  if jsonb_array_length(coalesce(p_records, '[]'::jsonb)) > 10000 then
    raise exception 'Too many directory records';
  end if;

  select coalesce(jsonb_agg(x.value order by x.ordinality), '[]'::jsonb)
    into v_visible_records
    from jsonb_array_elements(coalesce(p_records, '[]'::jsonb))
         with ordinality as x(value, ordinality)
   where jsonb_typeof(x.value) = 'object'
     and lower(coalesce(x.value->>'isDeleted', 'false')) not in ('true', '1', 'yes')
     and lower(coalesce(x.value->>'is_deleted', 'false')) not in ('true', '1', 'yes');

  v_count := jsonb_array_length(v_visible_records);

  if p_directory = 'field_officers' then
    v_source_key := 'firebase:field_officers';
    v_source_type := 'field_officer';
    v_title := 'APML Field Officer Directory';
    v_path := 'field_officers';
  else
    v_source_key := 'firebase:directory';
    v_source_type := 'directory';
    v_title := 'APML Hub & Branch Directory';
    v_path := 'directory';
  end if;

  insert into ai_private.portal_knowledge_sources
    (source_key, source_type, title, visibility, metadata, content_hash, status, indexed_at, updated_at)
  values
    (v_source_key, v_source_type, v_title, 'public',
     jsonb_build_object('source', 'Firebase Realtime Database',
                        'firebase_path', v_path, 'record_count', v_count),
     md5(v_visible_records::text), 'indexed', now(), now())
  on conflict (source_key) do update set
    source_type = excluded.source_type,
    title = excluded.title,
    visibility = 'public',
    metadata = excluded.metadata,
    content_hash = excluded.content_hash,
    status = 'indexed',
    indexed_at = now(),
    updated_at = now();

  delete from ai_private.portal_knowledge_chunks where source_key = v_source_key;

  insert into ai_private.portal_knowledge_chunks(source_key, chunk_index, content)
  select v_source_key, batch_no::integer,
         left(string_agg(record_text, E'\n' order by ordinal), 12000)
    from (
      select floor((ordinality - 1) / 15)::integer as batch_no,
             ordinality as ordinal,
             jsonb_strip_nulls(value)::text as record_text
        from jsonb_array_elements(v_visible_records) with ordinality
    ) rows
   group by batch_no
   order by batch_no;

  get diagnostics v_chunks = row_count;
  return jsonb_build_object('success', true, 'directory', p_directory,
    'records', v_count, 'chunks', v_chunks, 'source_key', v_source_key,
    'visibility', 'public');
end;
$function$;

-- Serialize updates per directory, ignore older deliveries, and make retries idempotent.
create or replace function public.ai_sync_portal_directory_event(
  p_directory text,
  p_records jsonb,
  p_event_time timestamptz,
  p_event_id text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_last_time timestamptz;
  v_last_id text;
  v_result jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_directory not in ('directory', 'field_officers') then
    raise exception 'Unsupported Firebase directory';
  end if;
  if p_event_time is null or nullif(trim(coalesce(p_event_id, '')), '') is null then
    raise exception 'Firebase event time and ID are required';
  end if;
  if length(p_event_id) > 200 then raise exception 'Invalid Firebase event ID'; end if;

  insert into ai_private.firebase_directory_sync_state(directory)
  values (p_directory)
  on conflict (directory) do nothing;

  select last_event_time, last_event_id
    into v_last_time, v_last_id
    from ai_private.firebase_directory_sync_state
   where directory = p_directory
   for update;

  if p_event_time < v_last_time then
    return jsonb_build_object('success', true, 'directory', p_directory,
      'skipped', 'stale_event', 'last_event_time', v_last_time);
  end if;
  if p_event_time = v_last_time and p_event_id = v_last_id then
    return jsonb_build_object('success', true, 'directory', p_directory,
      'skipped', 'duplicate_event');
  end if;

  v_result := public.ai_sync_portal_directory(p_directory, p_records);

  update ai_private.firebase_directory_sync_state
     set last_event_time = p_event_time, last_event_id = p_event_id, updated_at = now()
   where directory = p_directory;

  return v_result || jsonb_build_object('event_time', p_event_time, 'event_id', p_event_id);
end;
$function$;

revoke all on function public.ai_sync_portal_directory_event(text, jsonb, timestamptz, text)
  from public, anon, authenticated;
grant execute on function public.ai_sync_portal_directory_event(text, jsonb, timestamptz, text)
  to service_role;
