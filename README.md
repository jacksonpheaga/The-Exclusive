# The Exclusive Jewellery Catalogue

A responsive jewellery catalogue for **The Exclusive** with WhatsApp enquiries, Supabase inventory management, admin login, image uploads, product CRUD, visibility controls, and stock tracking.

## GitHub Upload Checklist

Upload the contents of this `the-exclusive-jewellery/` folder as the GitHub repository. The project is a static HTML/CSS/JavaScript site, so it can run on GitHub Pages.

Before publishing:

1. Confirm your Supabase table, storage bucket, and policies are created.
2. Confirm `js/supabase-config.js` has your public Supabase project URL and publishable key.
3. Confirm `js/main.js` has the correct WhatsApp number.
4. Create at least one Supabase Auth admin user for `login.html`.
5. In GitHub Pages, set the source to the repository root if these files are at the repo root.

The included `.nojekyll` file helps GitHub Pages serve the static files as-is.

## Project Files

```text
the-exclusive-jewellery/
|-- .gitignore
|-- .nojekyll
|-- index.html
|-- admin.html
|-- login.html
|-- README.md
|-- css/
|   |-- styles.css
|   |-- admin.css
|-- js/
|   |-- supabase-config.js
|   |-- main.js
|   |-- admin.js
|   |-- auth.js
|   |-- products.js  # legacy sample data reference only; not loaded by the website
|-- assets/
    |-- images/
        |-- products/
```


## Database Migration Setup

The production Supabase migration lives here:

```text
supabase/migrations/001_initial_schema.sql
```

To run it:

1. Open your Supabase project.
2. Go to **SQL Editor**.
3. Open `supabase/migrations/001_initial_schema.sql` from this project.
4. Copy the full SQL file into Supabase SQL Editor.
5. Click **Run**.

The migration is safe to run again because it uses:

- `create table if not exists`
- `alter table ... add column if not exists`
- `create index if not exists`
- `drop policy if exists` before recreating policies
- `drop trigger if exists` before recreating the products `updated_at` trigger
- `on conflict do nothing` for seed collections

### Add an Admin User

After creating a Supabase Auth user in **Authentication > Users**, add that user to `public.admin_users` so they can manage products and uploads.

Run this in Supabase SQL Editor, replacing the email:

```sql
insert into public.admin_users (user_id, email)
select id, email
from auth.users
where email = 'admin@example.com'
on conflict (user_id) do nothing;
```

The admin dashboard uses Supabase Auth plus the `admin_users` table. A logged-in user must be present in `admin_users` before product CRUD and storage uploads are allowed by RLS.

### Public Key Safety

The website uses the Supabase anon/publishable key in `js/supabase-config.js`. This is safe in browser code only when Row Level Security is enabled and policies are correctly configured.

Never expose your Supabase `service_role` key in GitHub, frontend JavaScript, HTML, or any public file. The service role key bypasses RLS and must stay private on a secure server only.
## 1. Set Up Supabase

1. Create a Supabase project.
2. Open the SQL Editor.
3. Run the table SQL below.
4. Create an admin user in Authentication.
5. Create the image storage bucket.
6. Add your Supabase URL and publishable key in `js/supabase-config.js`.

## 2. Create the Products Table

Run this SQL in Supabase SQL Editor:

```sql
create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  price numeric not null,
  description text,
  image_url text,
  stock_quantity integer default 0,
  is_visible boolean default true,
  created_at timestamp with time zone default now()
);
```

For a simple beginner setup, you can allow public read access for visible products and require authenticated users for admin changes:

```sql
alter table products enable row level security;

create policy "Public can view visible products"
on products for select
using (is_visible = true or auth.role() = 'authenticated');

create policy "Authenticated admins can insert products"
on products for insert
to authenticated
with check (true);

create policy "Authenticated admins can update products"
on products for update
to authenticated
using (true)
with check (true);

create policy "Authenticated admins can delete products"
on products for delete
to authenticated
using (true);
```

## 3. Create the Product Images Bucket

In Supabase Storage, create a bucket called:

```text
product-images
```

Make the bucket public so uploaded product images can display on the customer website.

Suggested storage policies:

```sql
create policy "Public can read product images"
on storage.objects for select
using (bucket_id = 'product-images');

create policy "Authenticated admins can upload product images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'product-images');

create policy "Authenticated admins can update product images"
on storage.objects for update
to authenticated
using (bucket_id = 'product-images')
with check (bucket_id = 'product-images');
```

## 4. Supabase URL and Publishable Key

Open `js/supabase-config.js` to update the public project URL and publishable key if needed:

```js
const SUPABASE_URL = "https://your-project.supabase.co";
const SUPABASE_ANON_KEY = "your-publishable-key";
```

These values are safe to use in a browser when Row Level Security policies are configured correctly. Do not put a Supabase service role key in this project.

## 5. Create an Admin User

In Supabase, go to **Authentication > Users** and create a user with an email and password. Use that email and password on `login.html`.

## 6. Open the Website Locally

Open these files directly in your browser:

```text
index.html   # customer catalogue
login.html   # admin login
admin.html   # inventory dashboard, requires login
```

If your browser blocks local network requests, run a small local server from the project folder instead.

## 7. Add Products From Admin

1. Open `login.html`.
2. Login with the Supabase admin user.
3. Use the form in `admin.html` to add product name, category, price, description, stock quantity, and image.
4. Upload an image or paste an image URL.
5. Keep **Visible on public website** checked if customers should see the item.

## 8. Edit Stock Levels

In `admin.html`, use the quick stock input on each product card or click **Edit** and update the stock quantity in the form.

Stock labels work like this:

```text
stock_quantity > 5        In Stock
1 to 5                    Low Stock
0                         Sold Out
is_visible = false        Hidden in admin, not shown publicly
```

Sold-out products are shown publicly if visible, but the WhatsApp enquiry button is disabled.

## 9. Hide Sold-Out Products

In the admin dashboard, click **Hide** on any product. Hidden products stay in Supabase but do not appear on the customer website.

## 10. WhatsApp Number

Open `js/main.js` and update this value if the business number changes:

```js
const WHATSAPP_NUMBER = "26778244407";
```

Use the real business WhatsApp number with country code, no plus sign, and no spaces.

## Phase 2 Optional Product Columns

Run these statements if you want to use badges, collections, gallery images, SEO fields, sorting, and ratings in Supabase:

```sql
alter table products add column if not exists gallery_image_1 text;
alter table products add column if not exists gallery_image_2 text;
alter table products add column if not exists gallery_image_3 text;
alter table products add column if not exists gallery_image_4 text;
alter table products add column if not exists collection text;
alter table products add column if not exists is_new boolean default false;
alter table products add column if not exists is_best_seller boolean default false;
alter table products add column if not exists is_sale boolean default false;
alter table products add column if not exists is_limited boolean default false;
alter table products add column if not exists is_featured boolean default false;
alter table products add column if not exists seo_description text;
alter table products add column if not exists seo_keywords text;
alter table products add column if not exists display_order integer default 0;
alter table products add column if not exists average_rating numeric default 0;
alter table products add column if not exists review_count integer default 0;
```

Wishlist and recently viewed products are stored in the visitor's browser with `localStorage`. Review submission and WhatsApp enquiry tracking are prepared as UI placeholders for future server-side implementation.
## Notes

WhatsApp click-to-chat cannot attach image files automatically. The website includes the product image URL in the pre-filled WhatsApp message instead.

The image right-click and drag protections are only deterrents. Any image visible in a browser can still be captured.