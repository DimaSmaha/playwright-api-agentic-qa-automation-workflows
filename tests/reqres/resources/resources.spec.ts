import { test, expect } from '../../../fixtures/reqres';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import {
  resourceListResponseSchema,
  singleResourceResponseSchema,
} from '../../../schemas/resource.schema';

test.describe('Resources API', () => {
  test.describe('GET /api/unknown', () => {
    test('returns a paginated list of resources', async ({ resourcesController }) => {
      const { response, elapsed } = await resourcesController.getResources({ page: 1 });

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      validateSchema(resourceListResponseSchema, body);

      expect(body.page).toBe(1);
      expect(body.data.length).toBeGreaterThan(0);
      expect(body.total).toBeGreaterThan(0);
    });

    test('returns page 2 with different resources than page 1', async ({
      resourcesController,
    }) => {
      const [{ response: r1 }, { response: r2 }] = await Promise.all([
        resourcesController.getResources({ page: 1 }),
        resourcesController.getResources({ page: 2 }),
      ]);

      expect(r1.status()).toBe(200);
      expect(r2.status()).toBe(200);

      const body1 = await r1.json();
      const body2 = await r2.json();

      validateSchema(resourceListResponseSchema, body1);
      validateSchema(resourceListResponseSchema, body2);

      const ids1 = new Set((body1.data as Array<{ id: number }>).map((r) => r.id));
      for (const resource of body2.data as Array<{ id: number }>) {
        expect(ids1.has(resource.id), `Resource id ${resource.id} appeared on both pages`).toBe(
          false
        );
      }
    });
  });

  test.describe('GET /api/unknown/:id', () => {
    test('returns a single resource by id', async ({ resourcesController }) => {
      const { response, elapsed } = await resourcesController.getResource(2);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      validateSchema(singleResourceResponseSchema, body);

      expect(body.data.id).toBe(2);
      expect(body.data.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(body.data.year).toBeGreaterThan(1990);
    });

    test('returns 404 for a non-existent resource', async ({ resourcesController }) => {
      const { response, elapsed } = await resourcesController.getResource(999999);

      assertResponseTime(elapsed);
      expect(response.status()).toBe(404);
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      expect(body).toEqual({});
    });
  });
});
