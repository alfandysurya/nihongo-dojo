# Supabase setup for Nihongo Dojo sync

With Supabase configured the app is **private**: nothing opens until you sign in, and only emails on your allowlist can create an account. Without the two env vars the app is open and works offline on one device. Follow these steps once.

1. **Create the project.** Go to https://supabase.com, sign in, click New project (free plan). Pick a region near you and save the database password somewhere safe.
2. **Create the tables and functions.** Open SQL Editor > New query, paste the whole of `supabase/migrations/0001_init.sql` and click Run. It should say "Success. No rows returned". Do the same with `supabase/migrations/0002_private_allowlist.sql`.
   Then add your own email to the allowlist (in the SQL editor, never in the repo):
   `insert into public.allowed_emails (email) values ('you@example.com');`
3. **Email sign-in.** Authentication > Providers > Email: enabled by default. With Supabase's built-in mailer the email has a sign-in link: open it in the browser you study in. Editing the templates to send a 6-digit code instead (`<p>{{ .Token }}</p>`) needs custom SMTP (Authentication > Emails > SMTP Settings); the app accepts either.
4. **Google (optional).** Authentication > Providers > Google: enable, paste a Google Cloud OAuth client id and secret (Google Cloud Console > APIs & Services > Credentials > OAuth client, type Web, with the redirect URL shown by Supabase). Skip this if the email code is enough.
5. **URLs.** Authentication > URL Configuration: set Site URL to `https://alfandysurya.github.io/nihongo-dojo/` and add Redirect URLs `https://alfandysurya.github.io/nihongo-dojo/**` and `http://localhost:5173/**`.
6. **Copy the keys.** Project Settings > API (or Data API): copy the Project URL and the `anon` public key.
   - GitHub Pages: they live in `.env.production` (committed; the publishable key is public by design).
   - Local dev: put the same two lines in `.env.local`.
   The anon key is meant to be public; row level security and the allowlist protect the data.
7. **Sign in.** Open the app: it now shows the sign-in screen. Enter your email, type the 6-digit code. Any progress already on that device uploads.
8. **Lock sign-ups (extra safety).** Authentication > Sign In / Providers > turn off "Allow new users to sign up" after your first sign-in. The allowlist already blocks other emails; this is a second lock.

Notes
- Free projects pause after 7 days without requests; daily study keeps it awake. A paused project only stops sync.
- Call `select prune_answers();` (SQL editor, or a daily scheduled job) occasionally to drop answers older than 90 days on the server.
- Every row is protected by row level security (`user_id = auth.uid()`).
