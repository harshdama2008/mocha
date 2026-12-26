import type { AuthorizeParams, PaymentGateway } from '../paymentGateway';

export type FakeIntentStatus = 'requires_capture' | 'captured' | 'canceled';

export interface FakeIntent {
  id: string;
  amountCents: number;
  status: FakeIntentStatus;
  metadata: Record<string, string>;
}

export interface CaptureAttempt {
  paymentIntentId: string;
  ok: boolean;
}

export interface FakePaymentGateway extends PaymentGateway {
  intents: Map<string, FakeIntent>;
  /** Every capture call in order, including ones that threw. */
  captureAttempts: CaptureAttempt[];
  /** Makes the next capture of this intent throw, leaving it capturable. */
  failCaptureOnce(paymentIntentId: string): void;
}

let counter = 0;

/**
 * In-process stand-in for Stripe used by unit tests and the replayer. Mimics
 * just enough of manual-capture PaymentIntent semantics to catch state-
 * machine bugs: capturing or canceling twice, or capturing something already
 * canceled, throws the way a real Stripe call would (a card_error/
 * StripeInvalidRequestError from an intent no longer in `requires_capture`).
 */
export function createFakePaymentGateway(): FakePaymentGateway {
  const intents = new Map<string, FakeIntent>();
  const captureAttempts: CaptureAttempt[] = [];
  const failOnce = new Set<string>();

  return {
    intents,
    captureAttempts,

    failCaptureOnce(paymentIntentId: string) {
      failOnce.add(paymentIntentId);
    },

    async authorize(params: AuthorizeParams) {
      counter += 1;
      const id = `pi_fake_${counter}`;
      intents.set(id, {
        id,
        amountCents: params.amountCents,
        status: 'requires_capture',
        metadata: params.metadata,
      });
      return { id };
    },

    async capture(paymentIntentId: string) {
      const attempt: CaptureAttempt = { paymentIntentId, ok: false };
      captureAttempts.push(attempt);
      if (failOnce.delete(paymentIntentId)) {
        throw new Error(`capture: simulated failure for PaymentIntent ${paymentIntentId}`);
      }
      const intent = intents.get(paymentIntentId);
      if (!intent) throw new Error(`capture: unknown PaymentIntent ${paymentIntentId}`);
      if (intent.status !== 'requires_capture') {
        throw new Error(`capture: PaymentIntent ${paymentIntentId} is ${intent.status}, not capturable`);
      }
      intent.status = 'captured';
      attempt.ok = true;
    },

    async isCaptured(paymentIntentId: string) {
      const intent = intents.get(paymentIntentId);
      if (!intent) throw new Error(`isCaptured: unknown PaymentIntent ${paymentIntentId}`);
      return intent.status === 'captured';
    },

    async cancel(paymentIntentId: string) {
      const intent = intents.get(paymentIntentId);
      if (!intent) throw new Error(`cancel: unknown PaymentIntent ${paymentIntentId}`);
      if (intent.status !== 'requires_capture') {
        throw new Error(`cancel: PaymentIntent ${paymentIntentId} is ${intent.status}, not cancelable`);
      }
      intent.status = 'canceled';
    },
  };
}
