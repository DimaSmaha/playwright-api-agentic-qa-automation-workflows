import { APIRequestContext } from "@playwright/test";

export class PetstoreApiManager {
  private readonly _request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this._request = request;
  }
}
