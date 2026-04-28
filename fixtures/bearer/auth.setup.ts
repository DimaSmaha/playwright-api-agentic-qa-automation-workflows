import { test as setup, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { getBearerConfig, BEARER_AUTH_STATE_PATH } from '../../utils/env';

setup('authenticate bearer client', async ({ request }) => {
  const { baseUrl, username, password, authEndpoint } = getBearerConfig();

  const response = await request.post(`${baseUrl}${authEndpoint}`, {
    data: { email: username, password },
  });

  expect(response.status(), 'Auth endpoint must return 200').toBe(200);

  const body = (await response.json()) as { token?: string };
  expect(body.token, 'Auth response must contain a token').toBeTruthy();

  const authState = {
    cookies: [],
    origins: [],
    bearerToken: body.token as string,
  };

  fs.mkdirSync(path.dirname(BEARER_AUTH_STATE_PATH), { recursive: true });
  fs.writeFileSync(BEARER_AUTH_STATE_PATH, JSON.stringify(authState, null, 2), 'utf-8');

  console.log(`[auth.setup] Bearer token saved to ${BEARER_AUTH_STATE_PATH}`);
});
