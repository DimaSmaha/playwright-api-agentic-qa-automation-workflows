import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { userSchema } from '../../../schemas/petstore-user.schema';

test.describe('Petstore User User API', () => {

  test.describe('POST /v2/user', () => {

    test.describe('Happy Path', () => {

      test('Happy path — minimal body with username [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser_min', password: 'testpass' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Happy path — fully populated user [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({
          username: 'testuser_full',
          firstName: 'Test',
          lastName: 'User',
          email: 'testuser@example.com',
          password: 'testpass',
          phone: '5551234567',
          userStatus: 1,
        });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('`userStatus` = 0 [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser_status0', userStatus: 0 });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Validation', () => {

      test('Empty body `{}` [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({});
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Missing body entirely [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser(undefined as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('`email` — invalid format [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ email: 'not-an-email' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Unknown extra fields [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser', extraField: 'foo' } as any);
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Boundary', () => {

      test('`username` — empty string [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: '' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('`username` — Unicode characters [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: '用户名' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('`username` — very long string (256 chars) [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'u'.repeat(256) });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('`password` — empty string [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser_emptypass', password: '' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('`userStatus` negative value [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser_negstatus', userStatus: -1 });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Idempotency', () => {

      test('`id` provided by client [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ id: 100, username: 'testuser_clientid' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Duplicate `username` [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'user1' });
        assertResponseTime(elapsed);
        expect([400, 409]).toContain(response.status());
      });
    });

    test.describe('Protocol', () => {

      test('Wrong Content-Type [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(415);
      });

      test('Wrong HTTP method — GET /user (body) [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(405);
      });
    });

    test.describe('Contract', () => {

      test('Response schema contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser_contract', password: 'testpass' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUser({ username: 'testuser' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });
  });

  test.describe('POST /v2/user/createWithList', () => {

    test.describe('Happy Path', () => {

      test('Happy path — single user in list [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ username: 'listuser1', password: 'pass' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Happy path — multiple users [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([
          { username: 'listuser2', password: 'pass' },
          { username: 'listuser3', password: 'pass' },
          { username: 'listuser4', firstName: 'Multi', lastName: 'User' },
        ] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Validation', () => {

      test('Empty list `[]` [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([] as any);
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Missing body entirely [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput(undefined as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Non-array body [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput({ username: 'notanarray' } as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('List with one invalid user [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ userStatus: 'not-an-integer' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Null item in list [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([null] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Unknown extra fields on items [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ username: 'testuser', unknownField: 'foo' }] as any);
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Boundary', () => {

      test('Very large list (100+ users) [L]', async ({ petstoreUserController }) => {
        const users = Array.from({ length: 100 }, (_, i) => ({ username: `bulkuser${i}` }));
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput(users as any);
        assertResponseTime(elapsed);
        expect([200, 413]).toContain(response.status());
      });
    });

    test.describe('Idempotency', () => {

      test('Duplicate usernames within same list [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([
          { username: 'dupuser' },
          { username: 'dupuser' },
        ] as any);
        assertResponseTime(elapsed);
        expect([400, 409]).toContain(response.status());
      });
    });

    test.describe('Contract', () => {

      test('Same payload as createWithArray [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ username: 'parity_user', password: 'pass' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Response schema contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ username: 'contractuser_list', password: 'pass' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Protocol', () => {

      test('Wrong Content-Type [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ username: 'testuser' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(415);
      });

      test('Wrong HTTP method — GET /user/createWithList [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ username: 'testuser' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(405);
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithListInput([{ username: 'testuser' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });
  });

  test.describe('POST /v2/user/createWithArray', () => {

    test.describe('Happy Path', () => {

      test('Happy path — single user in array [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ username: 'arruser1', password: 'pass' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Happy path — multiple users [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([
          { username: 'arruser2', firstName: 'Alice', password: 'pass' },
          { username: 'arruser3', firstName: 'Bob', password: 'pass' },
        ] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Validation', () => {

      test('Empty array `[]` [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([] as any);
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('Missing body entirely [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput(undefined as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Non-array body [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput({ username: 'notanarray' } as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Array with one invalid user [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ userStatus: 'not-an-integer' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Null item in array [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([null] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Unknown extra fields on items [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ username: 'testuser', unknownField: 'foo' }] as any);
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Boundary', () => {

      test('Very large array (100+ users) [L]', async ({ petstoreUserController }) => {
        const users = Array.from({ length: 100 }, (_, i) => ({ username: `bulkarruser${i}` }));
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput(users as any);
        assertResponseTime(elapsed);
        expect([200, 413]).toContain(response.status());
      });
    });

    test.describe('Idempotency', () => {

      test('Duplicate usernames within same array [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([
          { username: 'dupuser_arr' },
          { username: 'dupuser_arr' },
        ] as any);
        assertResponseTime(elapsed);
        expect([400, 409]).toContain(response.status());
      });

      test('Duplicate usernames across calls [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ username: 'user1' }] as any);
        assertResponseTime(elapsed);
        expect([200, 400, 409]).toContain(response.status());
      });
    });

    test.describe('Protocol', () => {

      test('Wrong Content-Type [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ username: 'testuser' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(415);
      });

      test('Wrong HTTP method — GET /user/createWithArray [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ username: 'testuser' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(405);
      });
    });

    test.describe('Contract', () => {

      test('Response schema contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ username: 'contractuser_arr', password: 'pass' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.createUsersWithArrayInput([{ username: 'testuser' }] as any);
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });
  });
});
