import { BaseController, ApiResult } from './BaseController';

export interface CreateUsersWithArrayInputPayload {

}

export interface CreateUsersWithListInputPayload {

}

export interface UpdateUserPayload {
  id?: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  phone?: string;
  userStatus?: number;
}

export interface CreateUserPayload {
  id?: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  phone?: string;
  userStatus?: number;
}

export class PetstoreUserController extends BaseController {
  protected readonly basePath = '/v2/user';

  async createUsersWithArrayInput(payload: CreateUsersWithArrayInputPayload): Promise<ApiResult> {
    return this.post('/createWithArray', { data: payload });
  }

  async createUsersWithListInput(payload: CreateUsersWithListInputPayload): Promise<ApiResult> {
    return this.post('/createWithList', { data: payload });
  }

  async getUserByName(username: string): Promise<ApiResult> {
    return this.get(`/${username}`);
  }

  async updateUser(username: string, payload: UpdateUserPayload): Promise<ApiResult> {
    return this.put(`/${username}`, { data: payload });
  }

  async deleteUser(username: string): Promise<ApiResult> {
    return this.delete(`/${username}`);
  }

  async loginUser(params?: { username?: string; password?: string }): Promise<ApiResult> {
    return this.get('/login', { params });
  }

  async createUser(payload: CreateUserPayload): Promise<ApiResult> {
    return this.post('', { data: payload });
  }

  async logoutUser(): Promise<ApiResult> {
    return this.get('/logout');
  }
}