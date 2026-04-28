import { APIRequestContext, APIResponse } from '@playwright/test';

export abstract class BaseController {
  protected readonly request: APIRequestContext;
  protected abstract readonly basePath: string;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  protected url(subPath: string = ''): string {
    return `${this.basePath}${subPath}`;
  }

  protected async get(
    subPath: string = '',
    options?: Parameters<APIRequestContext['get']>[1]
  ): Promise<APIResponse> {
    return this.request.get(this.url(subPath), options);
  }

  protected async post(
    subPath: string = '',
    options?: Parameters<APIRequestContext['post']>[1]
  ): Promise<APIResponse> {
    return this.request.post(this.url(subPath), options);
  }

  protected async put(
    subPath: string = '',
    options?: Parameters<APIRequestContext['put']>[1]
  ): Promise<APIResponse> {
    return this.request.put(this.url(subPath), options);
  }

  protected async patch(
    subPath: string = '',
    options?: Parameters<APIRequestContext['patch']>[1]
  ): Promise<APIResponse> {
    return this.request.patch(this.url(subPath), options);
  }

  protected async delete(
    subPath: string = '',
    options?: Parameters<APIRequestContext['delete']>[1]
  ): Promise<APIResponse> {
    return this.request.delete(this.url(subPath), options);
  }
}
