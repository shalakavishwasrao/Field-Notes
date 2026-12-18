# Field Notes

An offline-first visit log for field agents working in areas with unreliable internet. Visits are stored per signed-in agent and queued locally until they can be synced to Supabase.

## Run the app

Requirements: Node.js 20.19 or newer, Expo Go installed on an Android or iOS device, and a configured Supabase project.

From the project folder, run this one command:

```sh
npm install && npm start
```

Scan the QR code shown in the terminal with Expo Go. Agents can register in the app, then sign in with email and password. Newly registered agents need an administrator to assign shops before they can log visits. The **Offline mode** switch can simulate a disconnected device; visits are saved locally and retried after connectivity returns. **Sync now** also retries failed visits.

## Supabase setup

1. Copy `.env.example` to `.env`, then set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` from the Supabase project's API settings. Never put a service-role key in the app.
2. In the Supabase SQL Editor, run [`supabase/migrations/20261218170000_agent_accounts_assignments.sql`](./supabase/migrations/20261218170000_agent_accounts_assignments.sql). This creates the shops, agent assignments, visit tables, and row-level security policies.
3. Enable email/password sign-ups in Supabase Auth settings. Agents can register in the app. Add shops and assign them to each agent through the SQL Editor. For example:

   ```sql
   insert into public.shops (name, address, contact)
   values ('Green Market', '10 Main Street', '555-0100')
   returning id;

   insert into public.agent_shop_assignments (agent_id, shop_id)
   values ('AGENT_AUTH_USER_UUID', 'SHOP_UUID');
   ```

4. Restart Expo after editing `.env`. Agents can sign in and view only their assigned shops; the database enforces visit ownership and assignment access.

Local visits, shop caches, and route plans are stored under the signed-in agent's ID. Existing data from earlier anonymous app versions is intentionally not claimed by the first account or migrated automatically.

For a reminder, choose **Follow-up** as the visit outcome and select a date. Allow notifications when prompted; reminders are scheduled locally for 9:00 AM and work offline. Follow-ups due today or earlier appear on the home screen.

To attach GPS coordinates to a visit, tap **Add GPS location** in the visit form. Location permission is requested only after this choice; visits can still be saved without location.

Use the optional **Quick notes** chips to add common reasons to a visit, then add any additional details in the free-text notes field.

For product discussions, add one or more products with quantities, units, sample requests, or order interest. These details are saved with the visit.

Use **Plan route** on the home screen to set a daily visit target and select shops from the directory. Mark stops complete as you go; logging a visit at a planned shop also completes that stop.

Run the unit tests with:

```sh
npm test
```

## Project layout

```text
App.tsx                    Expo entry point and safe-area provider
src/components/VisitCard.tsx
src/components/DailyRouteSummary.tsx Daily goal and route progress
src/screens/AuthGate.tsx   Session restore and sign-in routing
src/screens/LoginScreen.tsx Agent email/password sign-in
src/screens/DailyPlanScreen.tsx Route planning screen
src/screens/HomeScreen.tsx Today's visit list and visit form
src/services/reminderService.ts Local follow-up notifications
src/services/locationService.ts Optional foreground location capture
src/services/syncService.ts Authenticated, idempotent Supabase visit sync
src/services/assignedShopService.ts Assigned shop loading
src/services/supabaseClient.ts Supabase client and secure auth storage
supabase/migrations/              Agent, shop, visit tables and RLS policies
src/storage/shopStorage.ts Shop directory persistence
src/storage/visitStorage.ts Visit persistence
src/storage/dailyPlanStorage.ts Daily route persistence
src/types.ts               Shared visit and outcome types
src/utils/followUp.ts      Due follow-up sorting and reminder times
src/utils/dailyRoute.ts    Planned stop completion and goal progress
src/utils/noteTemplates.ts Quick note and free-text composition
src/utils/visitProducts.ts Product detail normalization and display
src/utils/visitSearch.ts   Visit history filtering
```

## What I’d do next

1. Add optional locally queued photo attachments with upload support.
2. Add visit export and date-range selection.
3. Add a small end-to-end test on Android and iOS, including account switching and app restart persistence.

## Current scope

The app includes agent authentication, assigned shops, today's visit list, daily route planning and visit goals, searchable history across all dates, optional product and order details, offline local follow-up reminders, per-shop visit history, user-scoped local persistence, and a retryable Supabase sync queue. Shop creation and assignment management are administrator tasks in Supabase; the client enforces read-only assigned-shop selection.
