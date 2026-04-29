import { test as base, APIRequestContext, request as playwrightRequest } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { getBearerConfig, BEARER_AUTH_STATE_PATH } from '../../utils/env';
import { BearerApiManager } from '../../api-manager/BearerApiManager';

interface BearerAuthState {
  cookies: unknown[];
  origins: unknown[];
  bearerToken: string;
}

async function getOrFetchBearerToken(): Promise<string> {
  if (fs.existsSync(BEARER_AUTH_STATE_PATH)) {
    const state = JSON.parse(fs.readFileSync(BEARER_AUTH_STATE_PATH, 'utf-8')) as Partial<BearerAuthState>;
    if (state.bearerToken) return state.bearerToken;
  }
  const { baseUrl, username, password, authEndpoint } = getBearerConfig();
  const ctx = await playwrightRequest.newContext();
  const resp = await ctx.post(`${baseUrl}${authEndpoint}`, {
    data: { email: username, password },
  });
  await ctx.dispose();
  const body = (await resp.json()) as { token?: string };
  if (!body.token) throw new Error('[fixture] Bearer auth failed — no token in response');
  const authState: BearerAuthState = { cookies: [], origins: [], bearerToken: body.token };
  fs.mkdirSync(path.dirname(BEARER_AUTH_STATE_PATH), { recursive: true });
  fs.writeFileSync(BEARER_AUTH_STATE_PATH, JSON.stringify(authState, null, 2), 'utf-8');
  return body.token;
}

type BearerFixtures = {
  bearerContext: APIRequestContext;
  bearerApiManager: BearerApiManager;
};

export const test = base.extend<BearerFixtures>({
  bearerContext: async ({}, use) => {
    const { baseUrl } = getBearerConfig();
    const token = await getOrFetchBearerToken();
    const context = await playwrightRequest.newContext({
      baseURL: baseUrl,
      extraHTTPHeaders: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });
    await use(context);
    await context.dispose();
  },

  bearerApiManager: async ({ bearerContext }, use) => {
    await use(new BearerApiManager(bearerContext));
  },
});

export { expect } from '@playwright/test';
