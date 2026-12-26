import { runScenario } from '../engine';
import { captureRetryScenario } from '../scenarios/captureRetry';

describe('replayer: capture-retry', () => {
  let logged: jest.SpyInstance;
  beforeEach(() => {
    logged = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => logged.mockRestore());

  it('stays pending_capture after the first sweep fails partway, and logs it', async () => {
    const throughFirstSweep = captureRetryScenario.events.slice(0, -1);
    const result = await runScenario({ ...captureRetryScenario, events: throughFirstSweep });

    expect(result.cart.status).toBe('pending_capture');
    expect([...result.intents.values()].map((i) => i.status)).toEqual([
      'captured',
      'requires_capture',
    ]);
    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged.mock.calls[0][0]).toContain(result.cart.id);
  });

  it('settles on the next sweep with each intent captured exactly once', async () => {
    const result = await runScenario(captureRetryScenario);
    const [first, second] = result.cartItems.map((ci) => ci.stripePaymentIntentId);

    expect(result.cart.status).toBe('settled');
    expect([...result.intents.values()].map((i) => i.status)).toEqual(['captured', 'captured']);
    // The second intent is attempted twice (fail, then succeed); the
    // already-captured first intent is never attempted again.
    expect(result.captureAttempts).toEqual([
      { paymentIntentId: first, ok: true },
      { paymentIntentId: second, ok: false },
      { paymentIntentId: second, ok: true },
    ]);
  });
});
