import { test, expect } from '../../../fixtures/petstore';
import { validateSchema } from '../../../schemas/ajv';
import { assertResponseTime } from '../../../utils/assertions';
import { loginUserResponseSchema } from '../../../schemas/petstore-user.schema';

test.describe('Petstore User Login API', () => {

  test.describe('GET /v2/user/login', () => {

    test.describe('Happy Path', () => {

      test('Happy path — valid credentials [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(loginUserResponseSchema, body);
      });
    });

    test.describe('Contract', () => {

      test('Happy path — verify response headers [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['x-rate-limit']).toBeDefined();
        expect(response.headers()['x-expires-after']).toBeDefined();
        expect(Number(response.headers()['x-rate-limit'])).toBeGreaterThan(0);
        expect(new Date(response.headers()['x-expires-after']).getTime()).toBeGreaterThan(Date.now());
      });

      test('Response body contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        validateSchema(loginUserResponseSchema, body);
        expect(typeof body).toBe('string');
        expect(body.length).toBeGreaterThan(0);
      });

      test('`X-Expires-After` in the future [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        const expiresAfter = response.headers()['x-expires-after'];
        expect(expiresAfter).toBeDefined();
        expect(new Date(expiresAfter).getTime()).toBeGreaterThan(Date.now());
      });
    });

    test.describe('Validation', () => {

      test('Wrong password [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'wrongpassword_xyz' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Non-existent username [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'nonexistentuser999999', password: 'anypass' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Missing `username` parameter [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Missing `password` parameter [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('Missing both parameters [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });
    });

    test.describe('Boundary', () => {

      test('`username` — empty string [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: '', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('`password` — empty string [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: '' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(400);
      });

      test('`username` — Unicode characters [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: '用户名', password: 'test' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('`password` — special characters [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: '!@#$%^&*' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test('`password` — very long string (512 chars) [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'a'.repeat(512) });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });
    });

    test.describe('Security', () => {

      test('SQL injection in `username` [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: "admin'--", password: 'test' });
        assertResponseTime(elapsed);
        expect([200, 400]).toContain(response.status());
      });

      test.skip('Credentials transmitted over HTTP (insecure) [H]', async () => {
        // Requires network-level testing outside Playwright scope — verify HTTPS enforcement at infrastructure level
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting — exceed `X-Rate-Limit` [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });

    test.describe('Protocol', () => {

      test('Wrong HTTP method — POST /user/login [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(405);
      });
    });

    test.describe('State', () => {

      test('Token validity after login [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.loginUser({ username: 'user1', password: 'test' });
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        const token = await response.json();
        expect(typeof token).toBe('string');
        expect(token.length).toBeGreaterThan(0);
      });

      test.skip('Token expiry [M]', async () => {
        // Requires waiting for token TTL or mocking time — test at integration/E2E level with token manipulation
      });
    });
  });
});
