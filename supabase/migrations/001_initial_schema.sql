-- The Exclusive Jewellery Website
-- Initial Supabase schema and security policies.
-- This migration is safe to run multiple times.

-- Required for gen_random_uuid().
create extension if not exists pgcrypto;

-- =========================================================
-- Helper: identify admins from public.admin_users.
-- =========================================================
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

-- =========================================================
-- Products table: Phase 1 + Phase 2 catalogue fields.
-- =========================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  price numeric not null,
  description text,
  image_url text,
  stock_quantity integer default 0,
  is_visible boolean default true,
  collection text,
  is_new boolean default false,
  is_best_seller boolean default false,
  is_sale boolean default false,
  is_limited boolean default false,
  is_featured boolean default false,
  seo_description text,
  seo_keywords text,
  display_order integer default 0,
  rating numeric default 0,
  review_count integer default 0,
  gallery_image_1 text,
  gallery_image_2 text,
  gallery_image_3 text,
  gallery_image_4 text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Existing databases may already have the Phase 1 products table.
-- Add all Phase 2 columns safely if they are missing.
alter table public.products add column if not exists collection text;
alter table public.products add column if not exists is_new boolean default false;
alter table public.products add column if not exists is_best_seller boolean default false;
alter table public.products add column if not exists is_sale boolean default false;
alter table public.products add column if not exists is_limited boolean default false;
alter table public.products add column if not exists is_featured boolean default false;
alter table public.products add column if not exists seo_description text;
alter table public.products add column if not exists seo_keywords text;
alter table public.products add column if not exists display_order integer default 0;
alter table public.products add column if not exists rating numeric default 0;
alter table public.products add column if not exists review_count integer default 0;
alter table public.products add column if not exists gallery_image_1 text;
alter table public.products add column if not exists gallery_image_2 text;
alter table public.products add column if not exists gallery_image_3 text;
alter table public.products add column if not exists gallery_image_4 text;
alter table public.products add column if not exists updated_at timestamp with time zone default now();

-- =========================================================
-- Admin users table: maps Supabase Auth users to admins.
-- Add the owner after creating a Supabase Auth user.
-- =========================================================
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  created_at timestamp with time zone default now()
);

-- =========================================================
-- Product reviews table.
-- =========================================================
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  is_visible boolean default true,
  created_at timestamp with time zone default now()
);

-- =========================================================
-- Collections table.
-- =========================================================
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  cover_image_url text,
  is_visible boolean default true,
  display_order integer default 0,
  created_at timestamp with time zone default now()
);

-- =========================================================
-- Enquiries table: future WhatsApp/enquiry tracking.
-- =========================================================
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_name text,
  customer_name text,
  customer_phone text,
  message text,
  source text default 'whatsapp',
  created_at timestamp with time zone default now()
);

-- =========================================================
-- Indexes for catalogue filtering, admin views, and lookups.
-- =========================================================
create index if not exists products_category_idx on public.products (category);
create index if not exists products_collection_idx on public.products (collection);
create index if not exists products_is_visible_idx on public.products (is_visible);
create index if not exists products_is_featured_idx on public.products (is_featured);
create index if not exists products_created_at_idx on public.products (created_at desc);
create index if not exists product_reviews_product_id_idx on public.product_reviews (product_id);
create index if not exists collections_slug_idx on public.collections (slug);
create index if not exists enquiries_product_id_idx on public.enquiries (product_id);

-- =========================================================
-- updated_at trigger for products.
-- =========================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_products_updated_at on public.products;
create trigger set_products_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

-- =========================================================
-- Enable Row Level Security.
-- =========================================================
alter table public.products enable row level security;
alter table public.admin_users enable row level security;
alter table public.product_reviews enable row level security;
alter table public.collections enable row level security;
alter table public.enquiries enable row level security;

-- =========================================================
-- Products RLS policies.
-- PostgreSQL does not support CREATE POLICY IF NOT EXISTS,
-- so each policy is dropped first and recreated.
-- =========================================================
drop policy if exists "Public can view visible products" on public.products;
create policy "Public can view visible products"
on public.products for select
to anon, authenticated
using (is_visible = true);

drop policy if exists "Admins can view all products" on public.products;
create policy "Admins can view all products"
on public.products for select
to authenticated
using (public.is_admin());

drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products"
on public.products for insert
to authenticated
with check (public.is_admin());

drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products"
on public.products for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products"
on public.products for delete
to authenticated
using (public.is_admin());

-- =========================================================
-- Admin users RLS policies.
-- =========================================================
drop policy if exists "Admins can view their own admin record" on public.admin_users;
create policy "Admins can view their own admin record"
on public.admin_users for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Admins can view all admin records if already in admin_users" on public.admin_users;
create policy "Admins can view all admin records if already in admin_users"
on public.admin_users for select
to authenticated
using (public.is_admin());

-- =========================================================
-- Product reviews RLS policies.
-- =========================================================
drop policy if exists "Public can view visible reviews" on public.product_reviews;
create policy "Public can view visible reviews"
on public.product_reviews for select
to anon, authenticated
using (is_visible = true);

drop policy if exists "Anyone can submit reviews" on public.product_reviews;
create policy "Anyone can submit reviews"
on public.product_reviews for insert
to anon, authenticated
with check (true);

drop policy if exists "Admins can manage reviews" on public.product_reviews;
create policy "Admins can manage reviews"
on public.product_reviews for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- =========================================================
-- Collections RLS policies.
-- =========================================================
drop policy if exists "Public can view visible collections" on public.collections;
create policy "Public can view visible collections"
on public.collections for select
to anon, authenticated
using (is_visible = true);

drop policy if exists "Admins can manage collections" on public.collections;
create policy "Admins can manage collections"
on public.collections for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- =========================================================
-- Enquiries RLS policies.
-- =========================================================
drop policy if exists "Admins can view enquiries" on public.enquiries;
create policy "Admins can view enquiries"
on public.enquiries for select
to authenticated
using (public.is_admin());

drop policy if exists "Anyone can create enquiry records" on public.enquiries;
create policy "Anyone can create enquiry records"
on public.enquiries for insert
to anon, authenticated
with check (true);

-- =========================================================
-- Storage bucket for product images.
-- =========================================================
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = excluded.public;

-- =========================================================
-- Storage policies for product-images bucket.
-- =========================================================
drop policy if exists "Anyone can view product images" on storage.objects;
create policy "Anyone can view product images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'product-images');

drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins can update product images" on storage.objects;
create policy "Admins can update product images"
on storage.objects for update
to authenticated
using (bucket_id = 'product-images' and public.is_admin())
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins can delete product images" on storage.objects;
create policy "Admins can delete product images"
on storage.objects for delete
to authenticated
using (bucket_id = 'product-images' and public.is_admin());

-- =========================================================
-- Seed default collections.
-- =========================================================
insert into public.collections (name, slug, description, display_order)
values
  ('Wedding', 'wedding', 'Elegant jewellery for bridal moments and wedding styling.', 1),
  ('Luxury', 'luxury', 'Premium pieces selected for refined occasions.', 2),
  ('Everyday', 'everyday', 'Simple jewellery for polished everyday wear.', 3),
  ('Gift', 'gift', 'Thoughtful jewellery and accessories for gifting.', 4),
  ('Trending', 'trending', 'Fresh favourites and customer-loved styles.', 5)
on conflict (slug) do nothing;