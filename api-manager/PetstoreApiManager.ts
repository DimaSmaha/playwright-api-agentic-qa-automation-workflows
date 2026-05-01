import { PetstorePetController } from '../controllers/PetstorePetController';
import { PetstoreUserController } from '../controllers/PetstoreUserController';
import { PetstoreStoreController } from '../controllers/PetstoreStoreController';
import { APIRequestContext } from "@playwright/test";

export class PetstoreApiManager {
  private readonly _request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this._request = request;
  }

  private _store?: PetstoreStoreController;

  get store(): PetstoreStoreController {
    this._store ??= new PetstoreStoreController(this._request);
    return this._store;
  }

  private _user?: PetstoreUserController;

  get user(): PetstoreUserController {
    this._user ??= new PetstoreUserController(this._request);
    return this._user;
  }

  private _pet?: PetstorePetController;

  get pet(): PetstorePetController {
    this._pet ??= new PetstorePetController(this._request);
    return this._pet;
  }
}
