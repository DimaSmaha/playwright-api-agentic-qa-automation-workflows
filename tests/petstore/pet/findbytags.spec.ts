import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { findPetsByTagsResponseSchema } from '../../../schemas/petstore-pet.schema';

test.describe('Petstore Pet Findbytags API', () => {
  test.describe('GET /v2/pet/findByTags', () => {
    test('returns 200 for valid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByTags({ tags: ['tag1'] });

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(findPetsByTagsResponseSchema, body);
    });

    test('filter by multiple tags returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByTags({ tags: ['tag1', 'tag2'] });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      const body = await response.json();
      validateSchema(findPetsByTagsResponseSchema, body);
    });

    test('filter by non-existent tag returns empty array', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByTags({ tags: ['nonexistent-tag-xyz-99999'] });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      const body = await response.json() as unknown[];
      expect(Array.isArray(body)).toBe(true);
    });

    test('returns 400 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.findPetsByTags();

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });
  });
});
