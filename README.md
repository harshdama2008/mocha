# Mocha

[![Test](https://github.com/harshdama2008/mocha/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/harshdama2008/mocha/actions/workflows/test.yml)

Mocha is a self-scan checkout prototype for a small unattended store. You scan what you take, you leave, and you get time to fix a mistake before you are charged.

It is an Expo (React Native) app with a Supabase backend and Stripe in test mode.

## The problem

I was charged $35 for a $5 energy drink at a campus Just Walk Out store. It took 2.5 weeks to get it fixed.

Mocha catches a mistake before the charge, not after.

## How it works

1. **Scan.** Each scanned item gets its own Stripe PaymentIntent with `capture_method: manual`. This is a hold, not a charge.
2. **Exit.** Leaving the store moves the cart to `pending_capture`. This starts a 10 minute correction window. The length is `CORRECTION_WINDOW_MS` in `src/config.ts`.
3. **Correct.** During the window, one scan can be voided (`correctScan`) or the whole cart can be disputed (`flagDispute`). Both cancel the hold instead of capturing it.
4. **Capture.** After the window, the remaining holds are captured and the cart becomes `settled`.

Cart status only moves one way:

```
open -> pending_capture -> settled
                        -> disputed
```

`src/server/cartService.ts` enforces this. A Postgres trigger in migration 0001 blocks any other change.

Each hold is captured once. If a capture fails partway through a cart, the next sweep skips the holds that were already captured and retries the rest.

Walking back into the store during the window does not reopen the cart or extend the window.

## Architecture

- **App** (`src/app`, `src/lib`). It scans barcodes with the camera and watches for the exit with OS geofencing. It never calls Stripe. It calls the backend through `src/lib/backendClient.ts`.
- **Cart logic** (`src/server/cartService.ts`). This holds all the cart rules. It depends on interfaces, not on Stripe or Supabase directly.
- **Payments** (`src/server/paymentGateway.ts`). `PaymentGateway` is the interface. `stripeGateway.ts` is the Stripe implementation. `testing/fakePaymentGateway.ts` is the in-memory fake used by tests.
- **Database** (`supabase/migrations`). Supabase Postgres stores items, carts, cart items, exit events, and disputes.
- **Edge Functions** (`supabase/functions`). These are thin HTTP handlers. They reuse the same `cartService.ts` that the tests run.
- **Row level security.** RLS is on for all five tables. The anon key can only read `items`. All other access goes through the Edge Functions.
- **Capture job.** A `pg_cron` job in migration 0002 calls the `capture-sweep` function every minute. The sweep captures carts whose window has closed. If one cart fails, it logs the error and continues with the others.

## Testing

`npm test` runs the Jest tests. They use in-memory fakes, so they need no network and no keys.

The replayer in `replayer/` runs scripted scan, exit, and capture events through the real cart logic. `npm run replay` prints the result of each scenario:

| Scenario | What it checks |
| --- | --- |
| `scan-small-item-set` | Every scan creates its own hold. |
| `exit-then-return` | Coming back does not reopen the cart or delay the capture. |
| `goodwin-hall` | A double scan is voided before capture. |
| `dispute-cancels-in-window` | A dispute cancels the hold. |
| `capture-then-dispute` | A settled cart cannot be disputed. |
| `capture-retry` | A failed capture is retried without capturing anything twice. |

`goodwinHall` is the permanent regression test for the bug that started this project. One drink is scanned twice, the extra scan is voided, and only one is charged. It must never be deleted, skipped, or weakened.

`scripts/replay-live.ts` runs live versions of the first five scenarios against a real Supabase project and Stripe test mode. It needs a deployed backend and a filled in `.env`:

```bash
node --env-file=.env --import tsx scripts/replay-live.ts
```

Before running it, set `MOCHA_CORRECTION_WINDOW_MS` to 8000 as a function secret, and unset it afterward, because the script gives up after 90 seconds.

## Limitations

- Stripe runs in test mode only. The code refuses live secret keys.
- Every cart uses one shared test Customer and PaymentMethod. There are no user accounts and no way to add a card.
- The app has no screen for voiding a single scan yet. The backend supports it, but the app can only flag the whole cart.
- The store geofence is a placeholder at 0,0. Set the real location in `src/config.ts`.
- Android geofencing does not register on the emulator. Development builds have a "Simulate exit (dev only)" button that sends the same exit event.
- A cart whose payment authorization has expired or been canceled will keep failing to capture and will not settle on its own.
- Flagging a cart after only some of its items were captured can leave it half captured and half canceled.
- Mocha does not detect items that were never scanned. It is not a theft prevention system.

## Local setup

You need Node.js and the Android SDK, with an emulator or a device.

```bash
npm ci
cp .env.example .env
```

Fill in `.env` with your Supabase project values and Stripe test-mode keys. Never use live keys.

```bash
npm test
npm run replay
npx expo run:android
```

Expo Go won't work, because the app needs background geofencing. Use the native build from `expo run:android`.

The tests and the replayer work without a backend. Scanning in the app needs a Supabase project with the migrations, seed data, Edge Functions, and function secrets in place. The secrets are set by `scripts/deploy-secrets.js`. Migration 0002 contains a hardcoded project URL, so change it if you use your own project.

## Demo

![Mocha demo](docs/demo.gif)

Recorded on the Android emulator, using the dev-only simulate exit button and a shortened correction window.
