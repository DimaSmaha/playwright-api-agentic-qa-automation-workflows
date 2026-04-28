import { APIResponse } from '@playwright/test';
import { BaseController } from './BaseController';

export interface CreateUserPayload {
  name: string;
  job: string;
}

export interface UpdateUserPayload {
  name?: string;
  job?: string;
}

export class UsersController extends BaseController {
  protected readonly basePath = '/api/users';

  async getUsers(params?: { page?: number; per_page?: number }): Promise<APIResponse> {
    return this.get('', { params });
  }

  async getUser(id: number | string): Promise<APIResponse> {
    return this.get(`/${id}`);
  }

  async createUser(payload: CreateUserPayload): Promise<APIResponse> {
    return this.post('', { data: payload });
  }

  async updateUser(id: number | string, payload: UpdateUserPayload): Promise<APIResponse> {
    return this.put(`/${id}`, { data: payload });
  }

  async patchUser(id: number | string, payload: Partial<UpdateUserPayload>): Promise<APIResponse> {
    return this.patch(`/${id}`, { data: payload });
  }

  async deleteUser(id: number | string): Promise<APIResponse> {
    return this.delete(`/${id}`);
  }
}
