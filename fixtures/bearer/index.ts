import { test as base, APIRequestContext, request as playwrightRequest } from '@playwright/test';
import * as fs from 'fs';
import { getBearerConfig, BEARER_AUTH_STATE_PATH } from '../../utils/env';
import { BearerApiManager } from '../../api-manager/BearerApiManager';

interface BearerAuthState {
  cookies: unknown[];
  origins: unknown[];
  bearerToken: string;
}

function readBearerToken(): string {
  if (!fs.existsSync(BEARER_AUTH_STATE_PATH)) {
    throw new Error(
      `[fixture] ${BEARER_AUTH_STATE_PATH} not found. ` +
        `Run the setup project first: npx playwright test --project=bearer-setup`
    );
  }
  const state = JSON.parse(fs.readFileSync(BEARER_AUTH_STATE_PATH, 'utf-8')) as BearerAuthState;
  if (!state.bearerToken) {
    throw new Error('[fixture] bearerToken field missing from bearerAuthState.json');
  }
  return state.bearerToken;
}

type BearerFixtures = {
  bearerContext: APIRequestContext;
  bearerApiManager: BearerApiManager;
};

export const test = base.extend<BearerFixtures>({
  bearerContext: async ({}, use) => {
    const { baseUrl } = getBearerConfig();
    const token = readBearerToken();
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
