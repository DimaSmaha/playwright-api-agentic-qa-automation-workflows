import { test as setup, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { BASE_URL, USERNAME, PASSWORD, AUTH_ENDPOINT, AUTH_STATE_PATH } from '../utils/env';

setup('authenticate', async ({ request }) => {
  const response = await request.post(`${BASE_URL}${AUTH_ENDPOINT}`, {
    data: {
      email: USERNAME,
      password: PASSWORD,
    },
  });

  expect(response.status(), 'Auth endpoint must return 200').toBe(200);

  const body = (await response.json()) as { token?: string };
  expect(body.token, 'Auth response must contain a token').toBeTruthy();

  const authState = {
    cookies: [],
    origins: [],
    bearerToken: body.token as string,
  };

  fs.mkdirSync(path.dirname(AUTH_STATE_PATH), { recursive: true });
  fs.writeFileSync(AUTH_STATE_PATH, JSON.stringify(authState, null, 2), 'utf-8');

  console.log(`[auth.setup] Token saved to ${AUTH_STATE_PATH}`);
});
