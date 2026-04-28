import { APIRequestContext, APIResponse } from '@playwright/test';
import { logger } from '../utils/logger';

export interface ApiResult {
  response: APIResponse;
  elapsed: number;
}

export abstract class BaseController {
  protected readonly request: APIRequestContext;
  protected abstract readonly basePath: string;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  protected url(subPath = ''): string {
    return `${this.basePath}${subPath}`;
  }

  private async timed(
    method: string,
    url: string,
    fn: () => Promise<APIResponse>,
    data?: unknown
  ): Promise<ApiResult> {
    logger.request(method, url, data);
    const start = Date.now();
    const response = await fn();
    const elapsed = Date.now() - start;
    const body = await response.text().catch(() => undefined);
    logger.response(method, url, response.status(), elapsed, body);
    return { response, elapsed };
  }

  protected async get(
    subPath = '',
    options?: Parameters<APIRequestContext['get']>[1]
  ): Promise<ApiResult> {
    const url = this.url(subPath);
    return this.timed('GET', url, () => this.request.get(url, options));
  }

  protected async post(
    subPath = '',
    options?: Parameters<APIRequestContext['post']>[1]
  ): Promise<ApiResult> {
    const url = this.url(subPath);
    return this.timed('POST', url, () => this.request.post(url, options), options?.data as unknown);
  }

  protected async put(
    subPath = '',
    options?: Parameters<APIRequestContext['put']>[1]
  ): Promise<ApiResult> {
    const url = this.url(subPath);
    return this.timed('PUT', url, () => this.request.put(url, options), options?.data as unknown);
  }

  protected async patch(
    subPath = '',
    options?: Parameters<APIRequestContext['patch']>[1]
  ): Promise<ApiResult> {
    const url = this.url(subPath);
    return this.timed('PATCH', url, () => this.request.patch(url, options), options?.data as unknown);
  }

  protected async delete(
    subPath = '',
    options?: Parameters<APIRequestContext['delete']>[1]
  ): Promise<ApiResult> {
    const url = this.url(subPath);
    return this.timed('DELETE', url, () => this.request.delete(url, options));
  }
}
