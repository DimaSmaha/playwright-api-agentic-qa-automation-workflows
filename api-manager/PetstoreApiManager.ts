import { APIRequestContext } from '@playwright/test';
import { PetstoreStoreController } from '../controllers/PetstoreStoreController';

export class PetstoreApiManager {
  private readonly _request: APIRequestContext;
  private _store?: PetstoreStoreController;

  get store(): PetstoreStoreController {
    this._store ??= new PetstoreStoreController(this._request);
    return this._store;
  }

  constructor(request: APIRequestContext) {
    this._request = request;
  }
}
