# Field Notes

An offline-first visit log for field agents working in areas with unreliable internet. Visits are saved on the device and can be synced later; the sync service is a local simulation for now.

## Run the app

Requirements: Node.js 20.19 or newer and Expo Go installed on an Android or iOS device.

From the project folder, run this one command:

```sh
npm install && npm start
```

Scan the QR code shown in the terminal with Expo Go. To test offline behavior, switch on **Offline mode**, log a visit, then switch it off and tap **Sync now** to retry failed visits.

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
src/screens/DailyPlanScreen.tsx Route planning screen
src/screens/HomeScreen.tsx Today's visit list and visit form
src/services/reminderService.ts Local follow-up notifications
src/services/locationService.ts Optional foreground location capture
src/services/syncService.ts Simulated sync API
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

1. Replace the fake sync stub with an authenticated API and durable server-side visit IDs.
2. Add a real device connectivity check and a background retry queue with idempotent requests.
3. Add visit export and date-range selection.
4. Add a small end-to-end test on Android and iOS, including app restart persistence.

## Current scope

The app includes today's visit list, daily route planning and visit goals, searchable history across all dates, optional product and order details, offline local follow-up reminders, a local shop directory with address and contact details, per-shop visit history, local persistence, and a controllable sync simulation. The public repo should contain only this project’s source and configuration; `node_modules`, build output, and generated native folders are ignored.
