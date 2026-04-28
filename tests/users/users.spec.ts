import { test, expect } from '../../fixtures/index';
import { validateSchema } from '../../schemas/ajv';
import {
  userListResponseSchema,
  singleUserResponseSchema,
  createdUserSchema,
  updatedUserSchema,
} from '../../schemas/user.schema';

test.describe('Users API', () => {
  test.describe('GET /api/users', () => {
    test('returns a paginated list of users', async ({ usersController }) => {
      const start = Date.now();
      const response = await usersController.getUsers({ page: 1 });
      const elapsed = Date.now() - start;

      // 1. Status code
      expect(response.status()).toBe(200);
      // 2. Response time
      expect(elapsed, `Response took ${elapsed}ms — exceeded 2000ms`).toBeLessThan(2000);
      // 3. Content-Type
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      // 4. Schema validation
      validateSchema(userListResponseSchema, body);

      // 5. Specific field assertions
      expect(body.page).toBe(1);
      expect(body.data.length).toBeGreaterThan(0);
      expect(body.per_page).toBeGreaterThan(0);
      expect(body.total).toBeGreaterThan(0);
    });

    test('returns page 2 with different users than page 1', async ({ usersController }) => {
      const [r1, r2] = await Promise.all([
        usersController.getUsers({ page: 1 }),
        usersController.getUsers({ page: 2 }),
      ]);

      expect(r1.status()).toBe(200);
      expect(r2.status()).toBe(200);

      const body1 = await r1.json();
      const body2 = await r2.json();

      validateSchema(userListResponseSchema, body1);
      validateSchema(userListResponseSchema, body2);

      const ids1 = new Set((body1.data as Array<{ id: number }>).map((u) => u.id));
      for (const user of body2.data as Array<{ id: number }>) {
        expect(ids1.has(user.id), `User id ${user.id} appeared on both pages`).toBe(false);
      }
    });
  });

  test.describe('GET /api/users/:id', () => {
    test('returns a single user by id', async ({ usersController }) => {
      const start = Date.now();
      const response = await usersController.getUser(2);
      const elapsed = Date.now() - start;

      // 1. Status code
      expect(response.status()).toBe(200);
      // 2. Response time
      expect(elapsed).toBeLessThan(2000);
      // 3. Content-Type
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      // 4. Schema validation
      validateSchema(singleUserResponseSchema, body);

      // 5. Specific field assertions
      expect(body.data.id).toBe(2);
      expect(body.data.email).toContain('@');
      expect(body.data.first_name).toBeTruthy();
    });

    test('returns 404 for a non-existent user', async ({ usersController }) => {
      const start = Date.now();
      const response = await usersController.getUser(999999);
      const elapsed = Date.now() - start;

      // 1. Status code
      expect(response.status()).toBe(404);
      // 2. Response time
      expect(elapsed).toBeLessThan(2000);
      // 3. Content-Type — ReqRes returns an empty object {} with content-type
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      // 4 & 5. Body must be an empty object (ReqRes 404 pattern)
      expect(body).toEqual({});
    });
  });

  test.describe('POST /api/users', () => {
    test('creates a new user and returns 201 with the created resource', async ({
      usersController,
    }) => {
      const payload = {
        name: 'Jane Tester',
        job: 'QA Engineer',
      };

      const start = Date.now();
      const response = await usersController.createUser(payload);
      const elapsed = Date.now() - start;

      // 1. Status code
      expect(response.status()).toBe(201);
      // 2. Response time
      expect(elapsed).toBeLessThan(2000);
      // 3. Content-Type
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      // 4. Schema validation
      validateSchema(createdUserSchema, body);

      // 5. Specific field assertions — echo check
      expect(body.name).toBe(payload.name);
      expect(body.job).toBe(payload.job);
      expect(body.id).toBeTruthy();
    });
  });

  test.describe('PUT /api/users/:id', () => {
    test('fully updates a user and returns the updated resource', async ({ usersController }) => {
      const payload = {
        name: 'Updated Name',
        job: 'Senior QA',
      };

      const start = Date.now();
      const response = await usersController.updateUser(2, payload);
      const elapsed = Date.now() - start;

      // 1. Status code
      expect(response.status()).toBe(200);
      // 2. Response time
      expect(elapsed).toBeLessThan(2000);
      // 3. Content-Type
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      // 4. Schema validation
      validateSchema(updatedUserSchema, body);

      // 5. Specific field assertions
      expect(body.name).toBe(payload.name);
      expect(body.job).toBe(payload.job);
      expect(body.updatedAt).toBeTruthy();
    });
  });

  test.describe('PATCH /api/users/:id', () => {
    test('partially updates a user and returns the updated resource', async ({
      usersController,
    }) => {
      const payload = { job: 'Lead QA' };

      const start = Date.now();
      const response = await usersController.patchUser(2, payload);
      const elapsed = Date.now() - start;

      // 1. Status code
      expect(response.status()).toBe(200);
      // 2. Response time
      expect(elapsed).toBeLessThan(2000);
      // 3. Content-Type
      expect(response.headers()['content-type']).toContain('application/json');

      const body = await response.json();

      // 4. Schema validation
      validateSchema(updatedUserSchema, body);

      // 5. Specific field assertion
      expect(body.job).toBe(payload.job);
    });
  });

  test.describe('DELETE /api/users/:id', () => {
    test('deletes a user and returns 204 with no body', async ({ usersController }) => {
      const start = Date.now();
      const response = await usersController.deleteUser(2);
      const elapsed = Date.now() - start;

      // 1. Status code
      expect(response.status()).toBe(204);
      // 2. Response time
      expect(elapsed).toBeLessThan(2000);
      // 3. Content-Type — 204 has no body; must not be an HTML error page
      const ct = response.headers()['content-type'] ?? '';
      expect(ct).not.toContain('text/html');

      // 4. No schema — 204 is intentionally body-less
      const body = await response.text();

      // 5. Specific: response body must be empty
      expect(body).toBe('');
    });
  });
});
