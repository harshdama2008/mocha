import { getStripeClient } from './stripeClient.ts';
import type { AuthorizedPaymentIntent, AuthorizeParams, PaymentGateway } from './paymentGateway.ts';

/** Real Stripe-backed PaymentGateway. Test mode only, per CLAUDE.md. */
export const stripeGateway: PaymentGateway = {
  async authorize(params: AuthorizeParams): Promise<AuthorizedPaymentIntent> {
    const stripe = getStripeClient();
    const intent = await stripe.paymentIntents.create({
      amount: params.amountCents,
      currency: 'usd',
      customer: params.customerId,
      payment_method: params.paymentMethodId,
      capture_method: 'manual',
      confirm: true,
      off_session: true,
      metadata: params.metadata,
    });
    return { id: intent.id };
  },

  async capture(paymentIntentId: string): Promise<void> {
    const stripe = getStripeClient();
    await stripe.paymentIntents.capture(paymentIntentId);
  },

  async isCaptured(paymentIntentId: string): Promise<boolean> {
    const stripe = getStripeClient();
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    // A manual-capture PaymentIntent only reaches 'succeeded' by being captured.
    return intent.status === 'succeeded';
  },

  async cancel(paymentIntentId: string): Promise<void> {
    const stripe = getStripeClient();
    await stripe.paymentIntents.cancel(paymentIntentId);
  },
};
