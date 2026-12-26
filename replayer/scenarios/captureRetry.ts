import type { Item } from '../../src/server/types';
import type { ReplayScenario } from '../engine';

const CORRECTION_WINDOW_MS = 60_000;

const ITEMS: Item[] = [
  {
    id: 'item_iced_mocha',
    barcode: '012345678905',
    name: 'Iced Mocha',
    priceCents: 450,
    createdAt: new Date(0).toISOString(),
  },
  {
    id: 'item_granola_bar',
    barcode: '041220576463',
    name: 'Granola Bar',
    priceCents: 250,
    createdAt: new Date(0).toISOString(),
  },
];

/**
 * A partial capture failure: the first sweep captures the first item, then
 * the second item's capture fails. The next sweep must capture only what's
 * left. Re-capturing the first item would be rejected by Stripe, leaving
 * the cart stuck in pending_capture forever.
 */
export const captureRetryScenario: ReplayScenario = {
  name: 'capture-retry',
  description: 'One capture fails on the first sweep; the next sweep captures only what is left.',
  items: ITEMS,
  customer: { stripeCustomerId: 'cus_capture_retry', stripePaymentMethodId: 'pm_capture_retry' },
  correctionWindowMs: CORRECTION_WINDOW_MS,
  events: [
    { type: 'scan', barcode: ITEMS[0].barcode, at: 0 },
    { type: 'scan', barcode: ITEMS[1].barcode, at: 500 },
    { type: 'exit', method: 'geofence_exit', at: 1000 },
    { type: 'failLastScanCaptureOnce', at: 1000 },
    { type: 'sweep', at: 1000 + CORRECTION_WINDOW_MS },
    { type: 'sweep', at: 1000 + CORRECTION_WINDOW_MS + 60_000 }, // the cron's next minute
  ],
};
