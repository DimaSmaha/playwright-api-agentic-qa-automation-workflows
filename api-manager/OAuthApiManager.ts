import { APIRequestContext } from '@playwright/test';

export class OAuthApiManager {
  private readonly _request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this._request = request;
  }

  // Add OAuth client controllers here as the API grows
}
