# Field Notes

An offline-first visit log for field agents working in areas with unreliable internet. Visits are saved on the device and can be synced later; the sync service is a local simulation for now.

## Run the app

Requirements: Node.js 20.19 or newer and Expo Go installed on an Android or iOS device.

From the project folder, run this one command:

```sh
npm install && npm start
```

Scan the QR code shown in the terminal with Expo Go. To test offline behavior, switch on **Offline mode**, log a visit, then switch it off and tap **Sync now** to retry failed visits.

Run the unit tests with:

```sh
npm test
```

## Project layout

```text
App.tsx                    Expo entry point and safe-area provider
src/components/VisitCard.tsx
src/screens/HomeScreen.tsx Today's visit list and visit form
src/services/syncService.ts Simulated sync API
src/storage/shopStorage.ts Shop directory persistence
src/storage/visitStorage.ts Visit persistence
src/types.ts               Shared visit and outcome types
```

## What I’d do next

1. Replace the fake sync stub with an authenticated API and durable server-side visit IDs.
2. Add a real device connectivity check and a background retry queue with idempotent requests.
3. Add a visit history screen for dates other than today.
4. Add a small end-to-end test on Android and iOS, including app restart persistence.

## Current scope

The app includes today's visit list, a local shop directory with address and contact details, per-shop visit history, local persistence, and a controllable sync simulation. The public repo should contain only this project’s source and configuration; `node_modules`, build output, and generated native folders are ignored.
