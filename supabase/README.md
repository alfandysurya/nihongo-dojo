# Supabase setup for Nihongo Dojo sync

Sync is optional: without the two env vars the app works fully offline on one device. Follow these steps once.

1. **Create the project.** Go to https://supabase.com, sign in, click New project (free plan). Pick a region near you and save the database password somewhere safe.
2. **Create the tables and functions.** Open SQL Editor > New query, paste the whole of `supabase/migrations/0001_init.sql` and click Run. It should say "Success. No rows returned".
3. **Email code sign-in.** Authentication > Providers > Email: enable it (Confirm email on is fine). Then Authentication > Email Templates > "Magic Link" (and "Confirm signup"): replace the body with the 6-digit code, for example:
   `<h2>Your Nihongo Dojo code</h2><p>{{ .Token }}</p>`
   The app asks you to type this code, so it works in the iPhone Home Screen app.
4. **Google (optional).** Authentication > Providers > Google: enable, paste a Google Cloud OAuth client id and secret (Google Cloud Console > APIs & Services > Credentials > OAuth client, type Web, with the redirect URL shown by Supabase). Skip this if the email code is enough.
5. **URLs.** Authentication > URL Configuration: set Site URL to your Vercel domain (for example `https://nihongo-dojo.vercel.app`) and add Redirect URLs: `https://nihongo-dojo.vercel.app/**` and `http://localhost:5173/**`.
6. **Copy the keys.** Project Settings > API: copy the Project URL and the `anon` public key. In Vercel: Project > Settings > Environment Variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then redeploy. For local dev put the same two lines in `.env.local`.
7. **Sign in once.** Open the app > Settings > Account, enter your email, type the 6-digit code. Your progress uploads.
8. **Lock sign-ups.** Authentication > Sign In / Providers (or Settings) > turn off "Allow new users to sign up". Your account keeps working; nobody else can create one. Do this after your first sign-in, because signing in first creates the account.

Notes
- Free projects pause after 7 days without requests; daily study keeps it awake. A paused project only stops sync.
- Call `select prune_answers();` (SQL editor, or a daily scheduled job) occasionally to drop answers older than 90 days on the server.
- Every row is protected by row level security (`user_id = auth.uid()`).
