import { BaseController, ApiResult } from './BaseController';

export class ResourcesController extends BaseController {
  protected readonly basePath = '/api/unknown';

  async getResources(params?: { page?: number; per_page?: number }): Promise<ApiResult> {
    return this.get('', { params });
  }

  async getResource(id: number | string): Promise<ApiResult> {
    return this.get(`/${id}`);
  }
}
