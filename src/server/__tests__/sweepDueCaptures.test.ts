import { createCartService } from '../cartService';
import { createFakePaymentGateway } from '../testing/fakePaymentGateway';
import { createInMemoryStore } from '../testing/inMemoryStore';

const BARCODE = '049000028911';

describe('sweepDueCaptures', () => {
  it('logs a failing cart and still settles the carts after it', async () => {
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const store = createInMemoryStore([
        {
          id: 'item_energy_drink',
          barcode: BARCODE,
          name: 'Energy Drink',
          priceCents: 500,
          createdAt: new Date(0).toISOString(),
        },
      ]);
      const gateway = createFakePaymentGateway();
      const service = createCartService(store, gateway, { correctionWindowMs: 1000 });

      const carts = [];
      for (let i = 0; i < 2; i += 1) {
        const cart = await service.openCart({
          stripeCustomerId: 'cus_1',
          stripePaymentMethodId: 'pm_1',
        });
        const cartItem = await service.scanItem(cart.id, BARCODE);
        if (i === 0) gateway.failCaptureOnce(cartItem.stripePaymentIntentId!);
        await service.recordExitEvent(cart.id, 'geofence_exit', new Date(0));
        carts.push(cart);
      }
      const [failing, healthy] = carts;

      const firstSweep = await service.sweepDueCaptures(new Date(1000));
      expect(firstSweep.map((c) => c.id)).toEqual([healthy.id]);
      expect((await store.getCart(healthy.id)).status).toBe('settled');
      expect((await store.getCart(failing.id)).status).toBe('pending_capture');
      expect(logged).toHaveBeenCalledTimes(1);
      expect(logged.mock.calls[0][0]).toContain(failing.id);

      const secondSweep = await service.sweepDueCaptures(new Date(2000));
      expect(secondSweep.map((c) => c.id)).toEqual([failing.id]);
      expect((await store.getCart(failing.id)).status).toBe('settled');
    } finally {
      logged.mockRestore();
    }
  });
});
