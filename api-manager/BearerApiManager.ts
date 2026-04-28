import { APIRequestContext } from '@playwright/test';

export class BearerApiManager {
  private readonly _request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this._request = request;
  }

  // Add bearer client controllers here as the API grows
}
