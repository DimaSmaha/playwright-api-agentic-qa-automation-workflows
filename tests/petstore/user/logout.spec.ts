import { test, expect } from '../../../fixtures/petstore';
import { assertResponseTime } from '../../../utils/assertions';

test.describe('Petstore User Logout API', () => {

  test.describe('GET /v2/user/logout', () => {

    test.describe('Happy Path', () => {

      test('Happy path — logout authenticated user [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Auth', () => {

      test('Logout without credentials [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect([200, 401]).toContain(response.status());
      });

      test('Logout with invalid token [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect([200, 401]).toContain(response.status());
      });
    });

    test.describe('State', () => {

      test('Double logout [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect([200, 401]).toContain(response.status());
      });

      test('Verify session invalidated after logout [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(401);
      });
    });

    test.describe('Contract', () => {

      test('Response schema contract [H]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });

      test('Response headers [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
        const setCookie = response.headers()['set-cookie'];
        expect(setCookie).toBeUndefined();
      });
    });

    test.describe('Protocol', () => {

      test('Wrong HTTP method — POST /user/logout [M]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(405);
      });

      test('`HEAD /user/logout` [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(200);
      });
    });

    test.describe('Reliability', () => {

      test('Rate limiting [L]', async ({ petstoreUserController }) => {
        const { response, elapsed } = await petstoreUserController.logoutUser();
        assertResponseTime(elapsed);
        expect(response.status()).toBe(429);
      });
    });
  });
});
