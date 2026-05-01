import {
  test as base,
  APIRequestContext,
  request as playwrightRequest,
} from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { getPetstoreConfig, PETSTORE_AUTH_STATE_PATH } from "../../utils/env";
import { PetstoreApiManager } from "../../api-manager/PetstoreApiManager";
import { PetstorePetController } from "../../controllers/PetstorePetController";
import { PetstoreStoreController } from "../../controllers/PetstoreStoreController";
import { PetstoreUserController } from "../../controllers/PetstoreUserController";

interface PetstoreAuthState {
  cookies: unknown[];
  origins: unknown[];
  accessToken: string;
}

async function getOrFetchPetstoreToken(): Promise<string> {
  if (fs.existsSync(PETSTORE_AUTH_STATE_PATH)) {
    const state = JSON.parse(
      fs.readFileSync(PETSTORE_AUTH_STATE_PATH, "utf-8"),
    ) as Partial<PetstoreAuthState>;
    if (state.accessToken) return state.accessToken;
  }
  const { baseUrl, tokenEndpoint, clientId, username, password } =
    getPetstoreConfig();
  const ctx = await playwrightRequest.newContext();
  const resp = await ctx.post(`${baseUrl}${tokenEndpoint}`, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    form: { grant_type: "password", client_id: clientId, username, password },
  });
  await ctx.dispose();
  const body = (await resp.json()) as { access_token?: string };
  if (!body.access_token)
    throw new Error(
      "[fixture] Petstore auth failed — no access_token in response",
    );
  const authState: PetstoreAuthState = {
    cookies: [],
    origins: [],
    accessToken: body.access_token,
  };
  fs.mkdirSync(path.dirname(PETSTORE_AUTH_STATE_PATH), { recursive: true });
  fs.writeFileSync(
    PETSTORE_AUTH_STATE_PATH,
    JSON.stringify(authState, null, 2),
    "utf-8",
  );
  return body.access_token;
}

type PetstoreFixtures = {
  petstoreContext: APIRequestContext;
  petstoreApiManager: PetstoreApiManager;
  petstorePetController: PetstorePetController;
  petstoreStoreController: PetstoreStoreController;
  petstoreUserController: PetstoreUserController;
};

export const test = base.extend<PetstoreFixtures>({
  petstoreContext: async ({}, use) => {
    const token = await getOrFetchPetstoreToken();
    const context = await playwrightRequest.newContext({
      baseURL: "https://petstore.swagger.io",
      extraHTTPHeaders: {
        Authorization: `Bearer ${token}`,
        api_key: process.env["PETSTORE_API_KEY"] ?? "special-key",
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
    await use(context);
    await context.dispose();
  },

  petstoreApiManager: async ({ petstoreContext }, use) => {
    await use(new PetstoreApiManager(petstoreContext));
  },

  petstorePetController: async ({ petstoreContext }, use) => {
    await use(new PetstorePetController(petstoreContext));
  },

  petstoreStoreController: async ({ petstoreContext }, use) => {
    await use(new PetstoreStoreController(petstoreContext));
  },

  petstoreUserController: async ({ petstoreContext }, use) => {
    await use(new PetstoreUserController(petstoreContext));
  },
});

export { expect } from "@playwright/test";
