import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { orderSchema } from '../../../schemas/petstore-store.schema';

test.describe('Petstore Store Order API', () => {
  test.describe('POST /v2/store/order', () => {
    test('returns 200 for valid request', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.placeOrder({ id: 1, petId: 1 });

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(orderSchema, body);
    });

    test('returns 400 for invalid request', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.placeOrder({} as Parameters<typeof petstoreStoreController.placeOrder>[0]);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });

    test.describe('Happy Path', () => {
      test('Place order with minimal payload (empty body)', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.placeOrder({});
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        const body = await response.json();
        validateSchema(orderSchema, body);
      });
    });

    test.describe('State Machine', () => {
      test('Place order with status=placed', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.placeOrder({ petId: 1, quantity: 1, status: 'placed' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        const body = await response.json();
        validateSchema(orderSchema, body);
        expect((body as { status?: string }).status).toBe('placed');
      });

      test('Place order with status=approved', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.placeOrder({ petId: 1, quantity: 1, status: 'approved' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Place order with status=delivered', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.placeOrder({ petId: 1, quantity: 1, status: 'delivered' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Validation', () => {
      test('Place order with negative quantity', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.placeOrder({ petId: 1, quantity: -1 });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Place order with malformed shipDate', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.placeOrder({ petId: 1, shipDate: 'not-a-date' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });
    });
  });

  test.describe('GET /v2/store/order/{orderId}', () => {
    test('returns 200 for valid request', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.getOrderById(1);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(orderSchema, body);
    });

    test('returns 400 for invalid request', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.getOrderById(0);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });

    test('returns 404 for non-existent resource', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.getOrderById(999999);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
    });

    test.describe('Happy Path', () => {
      test('Get order with valid ID (boundary max=10)', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.getOrderById(10);
        assertResponseTime(elapsed);
        expect([200, 404]).toContain(response.status());
      });

      test('Get order with valid mid-range ID (5)', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.getOrderById(5);
        assertResponseTime(elapsed);
        expect([200, 404]).toContain(response.status());
      });
    });

    test.describe('Validation', () => {
      test('Get order with negative ID (-1)', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.getOrderById(-1);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Get order with ID above maximum (11)', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.getOrderById(11);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });
    });
  });

  test.describe('DELETE /v2/store/order/{orderId}', () => {
    test('returns 400 for invalid request', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.deleteOrder(0);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });

    test('returns 404 for non-existent resource', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.deleteOrder(999999);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
    });

    test.describe('Happy Path', () => {
      test('Delete existing order with valid positive ID', async ({ petstoreStoreController }) => {
        const createResult = await petstoreStoreController.placeOrder({ petId: 1, quantity: 1, status: 'placed' });
        expect(createResult.response.status()).toBe(200);
        const created = await createResult.response.json();
        validateSchema(orderSchema, created);
        expect((created as { id?: number }).id).toBeDefined();
        const { response, elapsed } = await petstoreStoreController.deleteOrder((created as { id: number }).id);
        assertResponseTime(elapsed);
        expect([200, 204]).toContain(response.status());
      });
    });

    test.describe('Idempotency', () => {
      test('Delete is idempotent — delete already-deleted order', async ({ petstoreStoreController }) => {
        const createResult = await petstoreStoreController.placeOrder({ petId: 1, quantity: 1, status: 'placed' });
        const created = await createResult.response.json();
        validateSchema(orderSchema, created);
        const orderId = (created as { id: number }).id;
        await petstoreStoreController.deleteOrder(orderId);
        const { response, elapsed } = await petstoreStoreController.deleteOrder(orderId);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(404);
      });
    });

    test.describe('Lifecycle', () => {
      test('Deleted order no longer retrievable via GET', async ({ petstoreStoreController }) => {
        const createResult = await petstoreStoreController.placeOrder({ petId: 1, quantity: 1, status: 'placed' });
        const created = await createResult.response.json();
        validateSchema(orderSchema, created);
        const orderId = (created as { id: number }).id;
        await petstoreStoreController.deleteOrder(orderId);
        const { response } = await petstoreStoreController.getOrderById(orderId);
        expect([400, 404]).toContain(response.status());
      });
    });

    test.describe('Validation', () => {
      test('Delete with negative ID (-1)', async ({ petstoreStoreController }) => {
        const { response, elapsed } = await petstoreStoreController.deleteOrder(-1);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });
    });
  });
});
