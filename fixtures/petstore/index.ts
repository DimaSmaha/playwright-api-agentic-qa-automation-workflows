import { test as base, APIRequestContext, request as playwrightRequest } from '@playwright/test';
import { PetstoreApiManager } from '../../api-manager/PetstoreApiManager';
import { PetstoreStoreController } from '../../controllers/PetstoreStoreController';

type PetstoreFixtures = {
  petstoreContext: APIRequestContext;
  petstoreApiManager: PetstoreApiManager;
  petstoreStoreController: PetstoreStoreController;
};

export const test = base.extend<PetstoreFixtures>({
  petstoreContext: async ({}, use) => {
    const context = await playwrightRequest.newContext({
      baseURL: 'https://petstore.swagger.io',
      extraHTTPHeaders: {
        'api_key': process.env['PETSTORE_API_KEY'] ?? 'special-key',
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });
    await use(context);
    await context.dispose();
  },

  petstoreApiManager: async ({ petstoreContext }, use) => {
    await use(new PetstoreApiManager(petstoreContext));
  },

  petstoreStoreController: async ({ petstoreApiManager }, use) => {
    await use(petstoreApiManager.store);
  },
});

export { expect } from '@playwright/test';
