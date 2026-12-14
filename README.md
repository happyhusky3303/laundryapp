# Washday

## Production deployments

Push to main to run [Deploy Washday](https://github.com/happyhusky3303/laundryapp/actions/workflows/deploy.yml). Tests and the production build run before any deployment. Next the workflow applies pending SQL migrations, publishes the laundry function, then uploads dist to [Washday](https://washday-family.pages.dev). A failed step stops later steps. Earlier changes remain live, so keep migrations compatible with the previous release. Use Run workflow on main to retry after fixing credentials.

In repository Settings → Secrets and variables → Actions, maintain SUPABASE_ACCESS_TOKEN and CLOUDFLARE_API_TOKEN as secrets and VITE_SUPABASE_KEY and VITE_VAPID_PUBLIC_KEY as public variables. Rotate tokens before expiry. Keep the service role key, private VAPID key and scheduler secret out of GitHub. Add future schema changes as new timestamped files under supabase/migrations. Avoid editing migrations already deployed.

Use Node 24 and npm ci. Run npm run dev for a local demo, npm test for the model, embedded PostgreSQL and headless Edge checks. Tests assume Edge is installed and no VITE_SUPABASE_URL in the development environment. Use Settings to change member, language or threshold. Demo data stays in browser storage. Clear the site's storage to reset it.

## Private deployment

1. In a dedicated Supabase project enable anonymous sign-ins and allow new users so phones can create anonymous sessions. You can disable the Email provider. No mail server, passwords or manual user creation are needed. Apply both SQL files in supabase/migrations in filename order once. If house.sql is already installed, apply only the pair migration. It replaces the old access policy and removes unpaired notification registrations.
2. When ready to install, run this query once in the Supabase SQL editor. Each result is a private single-use code valid for 24 hours. Rerunning replaces all four phones, so use the single-slot query below for replacements.

~~~sql
select member, issue_phone(slot) as code from
(values (0,'Grandma'),(1,'Mom'),(2,'Dad'),(3,'Floor 4')) as family(slot,member);
~~~

3. Generate keys with npx web-push generate-vapid-keys and a separate random 32-byte hex secret for the scheduled job. Save VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto followed by a colon and your email) and CRON_SECRET in Supabase Edge Function secrets. Keep the keys stable. From this folder run npx supabase login and npx supabase functions deploy laundry --project-ref YOUR_REF --no-verify-jwt. The handler verifies the user through Auth or matches the scheduler secret itself.
4. The laundryapp project already has the washday job. For a fresh project enable pg_cron and the http extension in the extensions schema. Save the same CRON_SECRET in Supabase Vault under laundry_cron. Replace YOUR_REF below and run once as postgres. This direct call avoids storing bearer headers in the pg_net queue. A successful run means the worker acknowledged the request, even when no alerts were pending.

~~~sql
select cron.schedule('washday','* * * * *',$job$
do $run$
declare result extensions.http_response;
begin
 perform set_config('http.curlopt_timeout_ms','30000',true);
 select * into result from extensions.http((
 'POST','https://YOUR_REF.supabase.co/functions/v1/laundry',
 array[extensions.http_header('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='laundry_cron'))],
 'application/json','{}')::extensions.http_request);
 if result.status is distinct from 200 or (result.content::jsonb->>'ok') is distinct from 'true' then
 raise exception 'Washday failed HTTP %', result.status;
 end if;
end $run$;
$job$);
~~~

5. Build on Cloudflare Pages using npm run build, output dist, Node 24. Set only VITE_SUPABASE_URL, VITE_SUPABASE_KEY (publishable key) and VITE_VAPID_PUBLIC_KEY. Leave VITE_DEMO unset. Never expose the private or service role keys. Use the stable HTTPS production address.
6. Install on each phone before pairing. Use Safari Share > Add to Home Screen on iOS 16.4+ or Chrome > Install on Android. Open the installed app and enter the matching 12-character code once. Choose language in Settings then tap the bell and enable alerts. Enable again to update the alert language. Confirm a test alert, then perform the family drill in PLAN.md. Delivery depends on the device and network. A queued alert can arrive after pickup. Use the live app to check who claimed it.

To replace a phone or recover after clearing browser data, run SELECT issue_phone(1); for Mom, substituting 0 for Grandma, 2 for Dad or 3 for Floor 4. This revokes that slot and removes its notification subscription immediately. Pair the replacement and enable alerts again. To revoke without replacement use DELETE FROM family_phones WHERE member=1; with the appropriate slot. Anyone with access to an unlocked paired phone can use its basket.
