const mockRetrieve = jest.fn();

jest.mock('../stripeClient', () => ({
  getStripeClient: () => ({ paymentIntents: { retrieve: mockRetrieve } }),
}));

import { stripeGateway } from '../stripeGateway';

describe('stripeGateway.isCaptured', () => {
  // Stripe reports a captured manual-capture PaymentIntent as 'succeeded'.
  it.each([
    ['succeeded', true],
    ['requires_capture', false],
    ['canceled', false],
  ])('maps Stripe status %s to %s', async (status, expected) => {
    mockRetrieve.mockResolvedValue({ id: 'pi_123', status });
    await expect(stripeGateway.isCaptured('pi_123')).resolves.toBe(expected);
    expect(mockRetrieve).toHaveBeenCalledWith('pi_123');
  });
});
