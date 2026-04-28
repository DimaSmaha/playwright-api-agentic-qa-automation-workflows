import { supportSchema } from './user.schema';

export const resourceDataSchema = {
  type: 'object',
  required: ['id', 'name', 'year', 'color', 'pantone_value'],
  additionalProperties: false,
  properties: {
    id: { type: 'integer', minimum: 1 },
    name: { type: 'string', minLength: 1 },
    year: { type: 'integer' },
    color: { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' },
    pantone_value: { type: 'string', minLength: 1 },
  },
};

export const resourceListResponseSchema = {
  type: 'object',
  required: ['page', 'per_page', 'total', 'total_pages', 'data', 'support'],
  properties: {
    page: { type: 'integer', minimum: 1 },
    per_page: { type: 'integer', minimum: 1 },
    total: { type: 'integer', minimum: 0 },
    total_pages: { type: 'integer', minimum: 1 },
    data: { type: 'array', items: resourceDataSchema },
    support: supportSchema,
  },
};

export const singleResourceResponseSchema = {
  type: 'object',
  required: ['data', 'support'],
  properties: {
    data: resourceDataSchema,
    support: supportSchema,
  },
};
