import { test as setup, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { getPetstoreConfig, PETSTORE_AUTH_STATE_PATH } from '../../utils/env';

setup('authenticate petstore client', async ({ request }) => {
  const { baseUrl, tokenEndpoint, clientId, username, password } = getPetstoreConfig();

  const response = await request.post(`${baseUrl}${tokenEndpoint}`, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    form: {
      grant_type: 'password',
      client_id: clientId,
      username,
      password,
    },
  });

  expect(response.status(), 'Petstore token endpoint must return 200').toBe(200);

  const body = (await response.json()) as { access_token?: string };
  expect(body.access_token, 'Petstore OAuth response must contain access_token').toBeTruthy();

  const authState = {
    cookies: [],
    origins: [],
    accessToken: body.access_token as string,
  };

  fs.mkdirSync(path.dirname(PETSTORE_AUTH_STATE_PATH), { recursive: true });
  fs.writeFileSync(PETSTORE_AUTH_STATE_PATH, JSON.stringify(authState, null, 2), 'utf-8');

  console.log(`[auth.setup] Petstore access token saved to ${PETSTORE_AUTH_STATE_PATH}`);
});
