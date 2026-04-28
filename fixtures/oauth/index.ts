import { test as base, APIRequestContext, request as playwrightRequest } from '@playwright/test';
import * as fs from 'fs';
import { getPetstoreConfig, PETSTORE_AUTH_STATE_PATH } from '../../utils/env';
import { OAuthApiManager } from '../../api-manager/OAuthApiManager';

interface PetstoreAuthState {
  cookies: unknown[];
  origins: unknown[];
  accessToken: string;
}

function readAccessToken(): string {
  if (!fs.existsSync(PETSTORE_AUTH_STATE_PATH)) {
    throw new Error(
      `[fixture] ${PETSTORE_AUTH_STATE_PATH} not found. ` +
        `Run the setup project first: npx playwright test --project=oauth-setup`
    );
  }
  const state = JSON.parse(fs.readFileSync(PETSTORE_AUTH_STATE_PATH, 'utf-8')) as PetstoreAuthState;
  if (!state.accessToken) {
    throw new Error('[fixture] accessToken field missing from petstoreAuthState.json');
  }
  return state.accessToken;
}

type OAuthFixtures = {
  oauthContext: APIRequestContext;
  oauthApiManager: OAuthApiManager;
};

export const test = base.extend<OAuthFixtures>({
  oauthContext: async ({}, use) => {
    const { baseUrl } = getPetstoreConfig();
    const token = readAccessToken();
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

  oauthApiManager: async ({ oauthContext }, use) => {
    await use(new OAuthApiManager(oauthContext));
  },
});

export { expect } from '@playwright/test';
