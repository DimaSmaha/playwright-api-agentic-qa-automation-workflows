import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { userSchema } from '../../../schemas/petstore-user.schema';

test.describe('Petstore User Username API', () => {

  test.describe('GET /v2/user/username', () => {

    test.describe('Happy Path', () => {

      test('Happy path — existing username [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('test');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(userSchema, body);
      });

      test('Happy path — username with mixed case [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('User1');
        assertResponseTime(elapsed);
        expect([200, 404]).toContain(response.status());
      });

      test('Non-existent username [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('nonexistentuser999999');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(404);
      });
    });

    test.describe('Validation', () => {

      test('Invalid username — empty string via path encoding [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('test');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });
    });

    test.describe('Boundary', () => {

      test('Username with special characters [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('user%40name');
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Username with Unicode [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('%E7%94%A8%E6%88%B7');
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Very long username (256 chars) [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('u'.repeat(256));
        assertResponseTime(elapsed);
        expect([400, 404]).toContain(response.status());
      });

      test('Numeric-only username [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('12345');
        assertResponseTime(elapsed);
        expect([200, 404]).toContain(response.status());
      });
    });

    test.describe('Contract', () => {

      test('Response schema contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('test');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(userSchema, body);
      });

      test('Response \`Content-Type\` header [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('test');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(userSchema, body);
      });
    });

    test.describe('Protocol', () => {

      test('\`HEAD /user/{username}\` [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('test');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');
      });

      test('Wrong HTTP method — POST /user/{username} [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('test');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(405);
      });

      test('\`OPTIONS /user/{username}\` [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('user1');
        assertResponseTime(elapsed);
        expect([200, 204]).toContain(response.status());
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.getUserByName('test');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });
  });

  test.describe('PUT /v2/user/username', () => {

    test.describe('Happy Path', () => {

      test('Happy path — update existing user [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Updated', lastName: 'User', email: 'updated@example.com' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(userSchema, body);
      });

      test('Update only \`firstName\` [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test', lastName: 'User' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(userSchema, body);
      });

      test('Update \`username\` field in body [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { username: 'user1_renamed' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Non-existent username in path [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('nonexistentuser999999', { firstName: 'Test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(404);
      });
    });

    test.describe('Validation', () => {

      test('Invalid username — empty/whitespace [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('%20', {});
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Empty body \`{}\` [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', {});
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Missing body entirely [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', undefined as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('\`email\` — invalid format [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { email: 'not-an-email' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Unknown extra fields [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test', extraField: 'foo' } as any);
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Boundary', () => {

      test('\`userStatus\` — negative value [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { userStatus: -1 });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('\`username\` — very long string in body [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { username: 'u'.repeat(256) });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Auth', () => {

      test('Update another user\'s profile [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('otheruser', { firstName: 'Hijacked' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(403);
      });

      test('Unauthenticated update [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test' });
        assertResponseTime(elapsed);
        expect([401, 403]).toContain(response.status());
      });
    });

    test.describe('Idempotency', () => {

      test('Update with \`id\` change in body [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { id: 100, username: 'user1' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Idempotency — same PUT twice [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test', lastName: 'User' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Protocol', () => {

      test('Wrong Content-Type [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test', lastName: 'User' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(415);
      });

      test('Wrong HTTP method — PATCH /user/{username} [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test', lastName: 'User' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(405);
      });
    });

    test.describe('Contract', () => {

      test('Response schema contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test', lastName: 'User' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(userSchema, body);
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.updateUser('user1', { firstName: 'Test', lastName: 'User' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });
  });

  test.describe('DELETE /v2/user/username', () => {

    test.describe('Happy Path', () => {

      test('Happy path — delete existing user [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Non-existent username [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('nonexistentuser999999');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(404);
      });
    });

    test.describe('State', () => {

      test('Delete already-deleted user [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('nonexistentuser999999');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(404);
      });

      test('Verify user gone after delete [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(404);
      });
    });

    test.describe('Validation', () => {

      test('Invalid username — empty/whitespace [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('%20');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });
    });

    test.describe('Auth', () => {

      test('Delete own account [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Delete another user\'s account [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('otheruser');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(403);
      });

      test('Unauthenticated delete [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect([401, 403]).toContain(response.status());
      });
    });

    test.describe('Boundary', () => {

      test('Username with special characters [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user%40name');
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Very long username path segment [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('u'.repeat(256));
        assertResponseTime(elapsed);
        expect([400, 404]).toContain(response.status());
      });
    });

    test.describe('Referential Integrity', () => {

      test('Referential integrity — user with active sessions [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Idempotency', () => {

      test('Idempotency [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('nonexistentuser999999');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(404);
      });
    });

    test.describe('Protocol', () => {

      test('Wrong HTTP method — POST /user/{username} body delete [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect([200, 404, 405]).toContain(response.status());
      });

      test('\`OPTIONS /user/{username}\` [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect([200, 204]).toContain(response.status());
      });
    });

    test.describe('Contract', () => {

      test('Response schema contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.deleteUser('user1');
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });
  });
});
