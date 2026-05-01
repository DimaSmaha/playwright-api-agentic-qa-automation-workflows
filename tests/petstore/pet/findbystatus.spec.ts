import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { findPetsByStatusResponseSchema } from '../../../schemas/petstore-pet.schema';

test.describe('Petstore Pet Findbystatus API', () => {
  test.describe('GET /v2/pet/findByStatus', () => {
    test('returns 200 for valid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByStatus({ status: ['available'] });

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(findPetsByStatusResponseSchema, body);
    });

    test('filter by status pending returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByStatus({ status: ['pending'] });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      const body = await response.json() as Array<{ status?: string }>;
      validateSchema(findPetsByStatusResponseSchema, body);
      body.forEach(pet => expect(pet.status).toBe('pending'));
    });

    test('filter by status sold returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByStatus({ status: ['sold'] });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      const body = await response.json() as Array<{ status?: string }>;
      validateSchema(findPetsByStatusResponseSchema, body);
      body.forEach(pet => expect(pet.status).toBe('sold'));
    });

    test('filter by multiple statuses returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByStatus({ status: ['available', 'pending'] });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      const body = await response.json() as Array<{ status?: string }>;
      validateSchema(findPetsByStatusResponseSchema, body);
      body.forEach(pet => expect(['available', 'pending']).toContain(pet.status));
    });

    test('returns 400 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByStatus();

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });
  });
});
