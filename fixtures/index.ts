import { test as base, APIRequestContext, request as playwrightRequest } from '@playwright/test';
import * as fs from 'fs';
import { AUTH_STATE_PATH, BASE_URL } from '../utils/env';
import { ApiManager } from '../api-manager/ApiManager';
import { UsersController } from '../controllers/UsersController';
import { ResourcesController } from '../controllers/ResourcesController';

interface AuthState {
  cookies: unknown[];
  origins: unknown[];
  bearerToken: string;
}

function readBearerToken(): string {
  if (!fs.existsSync(AUTH_STATE_PATH)) {
    throw new Error(
      `[fixture] ${AUTH_STATE_PATH} not found. ` +
        `Run the setup project first: npx playwright test --project=setup`
    );
  }
  const state = JSON.parse(fs.readFileSync(AUTH_STATE_PATH, 'utf-8')) as AuthState;
  if (!state.bearerToken) {
    throw new Error('[fixture] bearerToken field missing from authState.json');
  }
  return state.bearerToken;
}

type ApiFixtures = {
  apiContext: APIRequestContext;
  apiManager: ApiManager;
  usersController: UsersController;
  resourcesController: ResourcesController;
};

export const test = base.extend<ApiFixtures>({
  apiContext: async ({}, use) => {
    const token = readBearerToken();
    const context = await playwrightRequest.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });
    await use(context);
    await context.dispose();
  },

  apiManager: async ({ apiContext }, use) => {
    await use(new ApiManager(apiContext));
  },

  usersController: async ({ apiManager }, use) => {
    await use(apiManager.users);
  },

  resourcesController: async ({ apiManager }, use) => {
    await use(apiManager.resources);
  },
});

export { expect } from '@playwright/test';
