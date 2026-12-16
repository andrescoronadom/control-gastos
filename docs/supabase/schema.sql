-- =============================================================================
-- Control de Gastos — Qué Gusto Repostería
-- Esquema idempotente para Sincronización Bidireccional + Storage Privado
-- Ejecutar completo en: Supabase Dashboard -> SQL Editor -> New query
-- =============================================================================

-- 1. Tabla principal de entidades sincronizadas (por usuario autenticado)
create table if not exists public.sync_entities (
  user_id uuid not null default auth.uid(),
  entity_type text not null check (
    entity_type in (
      'group',
      'category',
      'expense',
      'income',
      'income_pocket',
      'savings_goal',
      'payment_account',
      'order',
      'order_payment',
      'budget',
      'recurring_template',
      'receipt_meta'
    )
  ),
  entity_id text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, entity_type, entity_id)
);

-- Actualización idempotente para bases existentes que ya tenían sync_entities creada
alter table public.sync_entities
  drop constraint if exists sync_entities_entity_type_check;
alter table public.sync_entities
  add constraint sync_entities_entity_type_check check (
    entity_type in (
      'group',
      'category',
      'expense',
      'income',
      'income_pocket',
      'savings_goal',
      'payment_account',
      'order',
      'order_payment',
      'budget',
      'recurring_template',
      'receipt_meta'
    )
  );

create index if not exists sync_entities_user_updated_idx
  on public.sync_entities (user_id, updated_at desc);

alter table public.sync_entities enable row level security;

drop policy if exists "sync_entities_owner_all" on public.sync_entities;
create policy "sync_entities_owner_all"
  on public.sync_entities
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.sync_entities to authenticated;

-- 2. Vistas de solo lectura amigables para inspección rápida en Table Editor
create or replace view public.v_expenses
with (security_invoker = true) as
select
  user_id,
  entity_id as id,
  (payload ->> 'occurredOn') as occurred_on,
  (payload ->> 'merchant') as merchant,
  ((payload ->> 'totalAmountMinor')::bigint) as total_amount_minor,
  (payload ->> 'currency') as currency,
  (payload ->> 'paymentMethod') as payment_method,
  (payload ->> 'source') as source,
  (payload -> 'allocations') as allocations,
  updated_at
from public.sync_entities
where entity_type = 'expense'
  and deleted_at is null;

create or replace view public.v_orders
with (security_invoker = true) as
select
  user_id,
  entity_id as id,
  (payload ->> 'orderNumber') as order_number,
  (payload ->> 'orderedOn') as ordered_on,
  (payload ->> 'deliveryOn') as delivery_on,
  (payload ->> 'customerName') as customer_name,
  (payload ->> 'status') as status,
  ((payload ->> 'totalAmountMinor')::bigint) as total_amount_minor,
  (payload ->> 'currency') as currency,
  (payload ->> 'origin') as origin,
  updated_at
from public.sync_entities
where entity_type = 'order'
  and deleted_at is null;

grant select on public.v_expenses to authenticated;
grant select on public.v_orders to authenticated;

-- 3. Bucket privado de Supabase Storage para comprobantes y facturas comprimidas
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

drop policy if exists "receipts_owner_select" on storage.objects;
create policy "receipts_owner_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "receipts_owner_insert" on storage.objects;
create policy "receipts_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "receipts_owner_update" on storage.objects;
create policy "receipts_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "receipts_owner_delete" on storage.objects;
create policy "receipts_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
