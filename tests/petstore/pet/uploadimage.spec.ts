import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { apiResponseSchema } from '../../../schemas/petstore-pet.schema';

test.describe('Petstore Pet Uploadimage API', () => {
  test.describe('POST /v2/pet/{petId}/uploadImage', () => {
    test('returns 200 for valid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.uploadFile(1);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(apiResponseSchema, body);
    });

    test('returns 404 for non-existent pet', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.uploadFile(999999999);
      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
    });
  });
});
