import { BaseController, ApiResult } from './BaseController';

export interface PlaceOrderPayload {
  id?: number;
  petId?: number;
  quantity?: number;
  shipDate?: string;
  status?: 'placed' | 'approved' | 'delivered';
  complete?: boolean;
}

export class PetstoreStoreController extends BaseController {
  protected readonly basePath = '/v2/store';

  async getInventory(): Promise<ApiResult> {
    return this.get('/inventory');
  }

  async placeOrder(payload: PlaceOrderPayload): Promise<ApiResult> {
    return this.post('/order', { data: payload });
  }

  async getOrderById(orderId: number): Promise<ApiResult> {
    return this.get(`/order/${orderId}`);
  }

  async deleteOrder(orderId: number): Promise<ApiResult> {
    return this.delete(`/order/${orderId}`);
  }
}