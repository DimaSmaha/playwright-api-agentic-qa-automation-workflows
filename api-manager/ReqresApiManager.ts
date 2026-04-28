import { APIRequestContext } from '@playwright/test';
import { UsersController } from '../controllers/UsersController';
import { ResourcesController } from '../controllers/ResourcesController';

export class ReqresApiManager {
  private readonly _request: APIRequestContext;
  private _users?: UsersController;
  private _resources?: ResourcesController;

  constructor(request: APIRequestContext) {
    this._request = request;
  }

  get users(): UsersController {
    this._users ??= new UsersController(this._request);
    return this._users;
  }

  get resources(): ResourcesController {
    this._resources ??= new ResourcesController(this._request);
    return this._resources;
  }
}
