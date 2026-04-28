import { test as base, APIRequestContext, request as playwrightRequest } from '@playwright/test';
import { getReqresConfig } from '../../utils/env';
import { ReqresApiManager } from '../../api-manager/ReqresApiManager';
import { UsersController } from '../../controllers/UsersController';
import { ResourcesController } from '../../controllers/ResourcesController';

type ReqresFixtures = {
  reqresContext: APIRequestContext;
  reqresApiManager: ReqresApiManager;
  usersController: UsersController;
  resourcesController: ResourcesController;
};

export const test = base.extend<ReqresFixtures>({
  reqresContext: async ({}, use) => {
    const { baseUrl, apiKey } = getReqresConfig();
    const context = await playwrightRequest.newContext({
      baseURL: baseUrl,
      extraHTTPHeaders: {
        'x-api-key': apiKey,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });
    await use(context);
    await context.dispose();
  },

  reqresApiManager: async ({ reqresContext }, use) => {
    await use(new ReqresApiManager(reqresContext));
  },

  usersController: async ({ reqresApiManager }, use) => {
    await use(reqresApiManager.users);
  },

  resourcesController: async ({ reqresApiManager }, use) => {
    await use(reqresApiManager.resources);
  },
});

export { expect } from '@playwright/test';
