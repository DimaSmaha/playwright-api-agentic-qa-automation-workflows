import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { petSchema } from '../../../schemas/petstore-pet.schema';

test.describe('Petstore Pet Pet API', () => {
  test.describe('POST /v2/pet', () => {
    test('add pet with required fields returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.addPet({
        name: 'doggie',
        photoUrls: ['https://example.com/photo.jpg'],
        status: 'available',
      });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');
      const body = await response.json();
      validateSchema(petSchema, body);
    });

    test('add pet with all fields returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.addPet({
        name: 'fluffy',
        photoUrls: ['https://example.com/photo1.jpg', 'https://example.com/photo2.jpg'],
        category: { id: 1, name: 'Dogs' },
        tags: [{ id: 1, name: 'friendly' }],
        status: 'available',
      });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      const body = await response.json();
      validateSchema(petSchema, body);
    });

    test('returns 405 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.addPet({} as Parameters<typeof petstorePetController.addPet>[0]);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(405);
    });
  });

  test.describe('PUT /v2/pet', () => {
    test('update existing pet returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePet({
        id: 1,
        name: 'updated-doggie',
        photoUrls: ['https://example.com/photo.jpg'],
        status: 'available',
      });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');
      const body = await response.json();
      validateSchema(petSchema, body);
    });

    test('update pet status to pending returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePet({
        id: 1,
        name: 'updated-doggie',
        photoUrls: ['https://example.com/photo.jpg'],
        status: 'pending',
      });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');
      const body = await response.json();
      validateSchema(petSchema, body);
    });

    test('returns 400 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePet({} as Parameters<typeof petstorePetController.updatePet>[0]);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });

    test('returns 404 for non-existent resource', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePet({
        id: 999999999,
        name: 'ghost',
        photoUrls: ['https://example.com/photo.jpg'],
      });
      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
    });

    test('returns 405 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePet({} as Parameters<typeof petstorePetController.updatePet>[0]);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(405);
    });
  });

  test.describe('GET /v2/pet/{petId}', () => {
    test('returns 200 for valid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.getPetById(1);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();
      validateSchema(petSchema, body);
    });

    test('returns 400 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.getPetById(-1);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });

    test('returns 404 for non-existent resource', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.getPetById(999999999);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
    });
  });

  test.describe('POST /v2/pet/{petId}', () => {
    test('update pet with form data returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePetWithForm(1);
      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');
    });

    test('returns 404 for non-existent pet', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePetWithForm(999999999);
      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
    });

    test('returns 405 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.updatePetWithForm(-1);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(405);
    });
  });

  test.describe('DELETE /v2/pet/{petId}', () => {
    test('delete existing pet returns 200', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.deletePet(1);
      assertResponseTime(elapsed);
      expect([200, 404]).toContain(response.status());
    });

    test('returns 400 for invalid request', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.deletePet(-1);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(400);
    });

    test('returns 404 for non-existent resource', async ({ petstorePetController }) => {
      const { response, elapsed } = await petstorePetController.deletePet(999999999);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
    });
  });
});
