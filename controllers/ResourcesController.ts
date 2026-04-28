import { APIResponse } from '@playwright/test';
import { BaseController } from './BaseController';

export class ResourcesController extends BaseController {
  protected readonly basePath = '/api/unknown';

  async getResources(params?: { page?: number; per_page?: number }): Promise<APIResponse> {
    return this.get('', { params });
  }

  async getResource(id: number | string): Promise<APIResponse> {
    return this.get(`/${id}`);
  }
}
