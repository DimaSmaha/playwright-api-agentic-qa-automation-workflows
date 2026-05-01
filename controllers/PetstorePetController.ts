import { BaseController, ApiResult } from './BaseController';

export interface AddPetPayload {
  id?: number;
  category?: Record<string, unknown>;
  name?: string;
  photoUrls?: unknown[];
  tags?: unknown[];
  status?: 'available' | 'pending' | 'sold';
}

export interface UpdatePetPayload {
  id?: number;
  category?: Record<string, unknown>;
  name?: string;
  photoUrls?: unknown[];
  tags?: unknown[];
  status?: 'available' | 'pending' | 'sold';
}

export class PetstorePetController extends BaseController {
  protected readonly basePath = '/v2/pet';

  async uploadFile(petId: number): Promise<ApiResult> {
    return this.post(`/${petId}/uploadImage`);
  }

  async addPet(payload: AddPetPayload): Promise<ApiResult> {
    return this.post('', { data: payload });
  }

  async updatePet(payload: UpdatePetPayload): Promise<ApiResult> {
    return this.put('', { data: payload });
  }

  async findPetsByStatus(params?: { status?: string[] }): Promise<ApiResult> {
    const searchParams = new URLSearchParams();
    params?.status?.forEach(s => searchParams.append('status', s));
    return this.get('/findByStatus', { params: searchParams });
  }

  async findPetsByTags(params?: { tags?: string[] }): Promise<ApiResult> {
    const searchParams = new URLSearchParams();
    params?.tags?.forEach(t => searchParams.append('tags', t));
    return this.get('/findByTags', { params: searchParams });
  }

  async getPetById(petId: number): Promise<ApiResult> {
    return this.get(`/${petId}`);
  }

  async updatePetWithForm(petId: number): Promise<ApiResult> {
    return this.post(`/${petId}`);
  }

  async deletePet(petId: number): Promise<ApiResult> {
    return this.delete(`/${petId}`);
  }
}