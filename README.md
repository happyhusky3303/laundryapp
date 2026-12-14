# Washday

Use Node 24 and npm ci. Run npm run dev for a local demo, npm test for the model, embedded PostgreSQL and headless Edge checks. Tests assume Edge is installed and no VITE_SUPABASE_URL in the development environment. Use Settings to change member, language or threshold. Demo data stays in browser storage. Clear the site's storage to reset it.

## Private deployment

1. Create a dedicated Supabase project. Run supabase/migrations/20261214000100_house.sql in the SQL editor. Disable public signup. Create four confirmed email users in Authentication. In the magic link email template include {{ .Token }} for code login. Configure SMTP for delivery to family addresses.
2. Set numeric member IDs in app metadata by running the following in the SQL editor after replacing the sample addresses. Check that four rows return. The fourth account can change the load size.

~~~sql
update auth.users u set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)||jsonb_build_object('member',m.idx)
from (values ('grandma@example.com',0),('mom@example.com',1),('dad@example.com',2),('me@example.com',3)) m(email,idx)
where lower(u.email)=lower(m.email) returning u.email,raw_app_meta_data;
~~~

3. Generate keys with npx web-push generate-vapid-keys and a separate random 32-byte hex secret for the scheduled job. Save VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto followed by a colon and your email) and CRON_SECRET in Supabase Edge Function secrets. Keep the keys stable. From this folder run npx supabase login and npx supabase functions deploy laundry --project-ref YOUR_REF --no-verify-jwt. The handler verifies the user through Auth or matches the scheduler secret itself.
4. Enable Cron and pg_net in Supabase. Store the cron secret in Vault as laundry_cron. Schedule this SQL after replacing YOUR_REF.

~~~sql
select cron.schedule('washday','* * * * *',$job$
select net.http_post(
 url:='https://YOUR_REF.supabase.co/functions/v1/laundry',
 headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='laundry_cron')),
 body:='{}'::jsonb
);
$job$);
~~~

5. Build on Cloudflare Pages using npm run build, output dist, Node 24. Set only VITE_SUPABASE_URL, VITE_SUPABASE_KEY (publishable key) and VITE_VAPID_PUBLIC_KEY. Leave VITE_DEMO unset. Never expose the private or service role keys. Use the stable HTTPS production address.
6. Install on each phone before signing in. Use Safari Share > Add to Home Screen on iOS 16.4+ or Chrome > Install on Android. Choose language in Settings then tap the bell and enable alerts. Enable again to update the alert language. Confirm a test alert, then perform the family drill in PLAN.md. Delivery depends on the device and network. A queued alert can arrive after pickup. Use the live app to check who claimed it.

Signing out does not unsubscribe a phone. Disable site notifications and delete the corresponding devices row in Supabase when retiring a phone. For a lost phone revoke sessions as well. If uncertain delete all devices rows and enable alerts again on the remaining phones. Inspect deliveries with attempts >= 5 for exhausted retries. The database keeps the last 12 activity entries and retains request UUIDs for deduplication.
