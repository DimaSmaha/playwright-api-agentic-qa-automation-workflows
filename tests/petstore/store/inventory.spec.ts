import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { getInventoryResponseSchema } from '../../../schemas/petstore-store.schema';

test.describe('Petstore Store Inventory API', () => {
  test.describe('GET /v2/store/inventory', () => {
    test('returns 200 for valid request', async ({ petstoreStoreController }) => {
      const { response, elapsed } = await petstoreStoreController.getInventory();

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(getInventoryResponseSchema, body);
    });

    test.describe('Happy Path', () => {
      test('Response includes known pet statuses', async ({ petstoreStoreController }) => {
        const { response } = await petstoreStoreController.getInventory();
        expect(response.status()).toBe(200);
        const body = await response.json() as Record<string, number>;
        expect(Object.keys(body)).toEqual(expect.arrayContaining(['available', 'pending', 'sold']));
      });
    });

    test.describe('Data Integrity', () => {
      test('Inventory quantities are non-negative', async ({ petstoreStoreController }) => {
        const { response } = await petstoreStoreController.getInventory();
        expect(response.status()).toBe(200);
        const body = await response.json() as Record<string, number>;
        for (const value of Object.values(body)) {
          expect(value).toBeGreaterThanOrEqual(0);
        }
      });
    });

    test.describe('Authentication', () => {
      test('Missing api_key header returns 401', async ({ request }) => {
        const response = await request.get('https://petstore.swagger.io/v2/store/inventory');
        expect(response.status()).toBe(401);
      });

      test('Invalid api_key value returns 401', async ({ request }) => {
        const response = await request.get('https://petstore.swagger.io/v2/store/inventory', {
          headers: { api_key: 'invalid-key-xyz' },
        });
        expect(response.status()).toBe(401);
      });

      test('Empty string api_key returns 401', async ({ request }) => {
        const response = await request.get('https://petstore.swagger.io/v2/store/inventory', {
          headers: { api_key: '' },
        });
        expect(response.status()).toBe(401);
      });
    });
  });
});
