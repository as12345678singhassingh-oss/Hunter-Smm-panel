# Hunter SMM Panel starter

This is a starter scaffold, not a deployed or production-ready service. It provides a basic Supabase-connected dashboard shell. It does not include real payment processing, provider delivery, or fake-engagement services.

## Setup
1. Create a Supabase project.
2. Run `supabase/migrations/001_initial.sql` once in SQL Editor in a fresh project.
3. Edit `public/config.js` and add your Project URL and Publishable key. Never put a Secret/service-role key in browser code.
4. Deploy the `public` folder to a static host such as Cloudflare Pages.

The Edge Function folders are placeholders for later server-side implementation; no live order fulfilment or wallet crediting is enabled in this scaffold.
