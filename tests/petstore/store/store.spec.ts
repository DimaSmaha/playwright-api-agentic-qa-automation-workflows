import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { getInventoryResponseSchema, orderSchema } from '../../../schemas/petstore-store.schema';

test.describe('Petstore Store API', () => {
  test.describe('GET /v2/store/inventory', () => {
    test('returns 200 for valid request', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.getInventory();

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(getInventoryResponseSchema, body);
    });
  });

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
  });
});
