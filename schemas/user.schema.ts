export const supportSchema = {
  type: 'object',
  required: ['url', 'text'],
  properties: {
    url: { type: 'string' },
    text: { type: 'string' },
  },
};

export const userDataSchema = {
  type: 'object',
  required: ['id', 'email', 'first_name', 'last_name', 'avatar'],
  additionalProperties: false,
  properties: {
    id: { type: 'integer', minimum: 1 },
    email: { type: 'string', format: 'email' },
    first_name: { type: 'string', minLength: 1 },
    last_name: { type: 'string', minLength: 1 },
    avatar: { type: 'string', format: 'uri' },
  },
};

export const userListResponseSchema = {
  type: 'object',
  required: ['page', 'per_page', 'total', 'total_pages', 'data', 'support'],
  properties: {
    page: { type: 'integer', minimum: 1 },
    per_page: { type: 'integer', minimum: 1 },
    total: { type: 'integer', minimum: 0 },
    total_pages: { type: 'integer', minimum: 1 },
    data: { type: 'array', items: userDataSchema },
    support: supportSchema,
  },
};

export const singleUserResponseSchema = {
  type: 'object',
  required: ['data', 'support'],
  properties: {
    data: userDataSchema,
    support: supportSchema,
  },
};

export const createdUserSchema = {
  type: 'object',
  required: ['name', 'job', 'id', 'createdAt'],
  properties: {
    name: { type: 'string' },
    job: { type: 'string' },
    id: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' },
  },
};

export const updatedUserSchema = {
  type: 'object',
  required: ['name', 'job', 'updatedAt'],
  properties: {
    name: { type: 'string' },
    job: { type: 'string' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};
