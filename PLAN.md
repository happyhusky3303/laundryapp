# Family laundry app | Build and deployment plan

## First release

Build an installable web app (PWA) for one private household. Check both iPhones for iOS 16.4 or later before committing to this route. If either cannot update, evaluate a native client or a separate messaging channel before building the full interface.

| Member | Phone | Default basket |
| --- | --- | --- |
| Grandma | Android | Floor 2 |
| Mom | iPhone | Floor 3 |
| Dad | Android | Floor 3 |
| Me | iPhone | Floor 4 |

Each person has a separate login and notification subscription. Both parents update the same basket. Count each garment once, when placing it in the physical basket.

## 1. Prove alerts on the actual phones

- Set up a React, TypeScript and Vite app with a standalone web manifest, icons and service worker. Connect a private Git repository to Cloudflare Pages and deploy over HTTPS. Keep the production address stable because notification permissions belong to the site.
- Create a Supabase project. Disable public registration, invite the four members by email, and allow login via email code. Keep sessions signed in on personal phones. Enable row-level security. Restrict basket access to members and each subscription to its owner. Keep privileged keys and the VAPID private signing key in server secrets.
- Add an Enable alerts button that requests permission on tap, then stores a Web Push subscription for that device. Provide Send me a test and show permission status and recovery instructions.
- On each iPhone open the link in Safari, use Share > Add to Home Screen, then launch from the icon. On Android use Chrome > menu > Add to Home screen > Install. Sign in and enable alerts from the installed app.
- Verify a test message appears on each locked phone with the app closed and opens the correct household when tapped. Resolve issues before building the rest.

## 2. Build the shared basket screen

- Show the household total, progress toward a load and three floor counts. Put the current person's floor first with large +1 and +5 buttons, a correction control and Undo. Use high contrast, text labels and large tap targets.
- Start with 20 garments as a trial setting. Let the household admin edit it. Compare counts with a normal load over the first week. If bulky items skew the count, consider small, regular and bulky item weights later.
- Subscribe to changes with Supabase Realtime. Refresh on resume and reconnection. Show a connection warning and disable edits offline in version one. Confirm each saved change.
- Store household settings, members, floor counts, a change log, active collection, device subscriptions and pending deliveries. Use one server-side database transaction per action. Lock the household row, deduplicate request IDs, validate membership and prevent negative counts. Undo reverses only the user's own uncollected change.

## 3. Trigger and coordinate collection

- When the total goes from below the threshold to at least the threshold, create one open collection and queue one delivery per subscribed device in the same transaction. Recheck when settings change. Extra items do not trigger repeated alerts for the open collection.
- Example notification for 5 + 9 + 6 items
  > Laundry ready! 20 items across floors 2, 3 and 4. Tap to volunteer and collect the baskets.
- Use a scheduled Supabase Edge Function every minute to claim queued deliveries and send signed Web Push messages. Retry temporary failures with backoff, remove expired subscriptions and skip canceled alerts. Use unique collection/device keys and a shared notification tag per collection to reduce duplicates. Push timing and delivery depend on the phone and network. Keep the ready state visible in the app.
- First person to tap I'll collect wins the claim. Show their name to everyone and let them release it. If a correction drops the total below the threshold before anyone claims, cancel the pending collection and rearm.
- Show the collector a checklist. At each floor confirm the number actually picked up. Subtract only that amount atomically, preserving later additions and leftovers. Finish the round once each floor is collected or skipped. If a full load remains, queue a new round. Prevent repeated completion and accidental resets.

## 4. Verify and release

- Automate tests for simultaneous parent updates, duplicate requests, crossing from 19 to 24, staying above 20, simultaneous claims, corrections, partial pickup and a second load. Verify outsiders cannot read data or send alerts.
- Run a family drill with counts 5, 9 and 5. Add one on floor 4. Check all four phones receive one alert each. Add another item and check no repeat. Have Dad claim the round, collect 5, 9 and 6, and verify one item remains on floor 4 for everyone.
- Test denied permission, offline recovery and a failed delivery to one phone. Check that the other phones still receive alerts. Confirm Grandma can add an item and undo it unaided.
- Keep test data separate from production. Apply versioned database migrations, deploy the function and schedule, then publish the tested frontend. Verify production alerts, clear test counts and enter actual basket counts. Check provider pricing and inactivity limits before relying on a free tier.
- Keep the previous frontend deployment available for rollback. Check failed deliveries after the first week and retest when a phone is replaced or the app reinstalled.

## Technical references

- [Apple WebKit Home Screen push requirements](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Android web app installation](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)
- [Web Push subscriptions](https://web.dev/articles/push-notifications-subscribing-a-user)
- [Scheduling Supabase Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)
