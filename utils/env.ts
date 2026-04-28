import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `[env] Required environment variable "${key}" is missing. ` +
        `Check your .env file or CI secrets.`
    );
  }
  return value;
}

function optionalEnv(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const BASE_URL = requireEnv('BASE_URL');
export const USERNAME = requireEnv('USERNAME');
export const PASSWORD = requireEnv('PASSWORD');
export const AUTH_ENDPOINT = optionalEnv('AUTH_ENDPOINT', '/api/login');
export const REQUEST_TIMEOUT = parseInt(optionalEnv('REQUEST_TIMEOUT', '30000'), 10);

export const AUTH_STATE_PATH = path.resolve(process.cwd(), 'storage/authState.json');
