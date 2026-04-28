import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `[env] Required environment variable "${key}" is missing. ` +
        `Check your .env file or CI secrets.`,
    );
  }
  return value;
}

function optionalEnv(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const REQUEST_TIMEOUT = parseInt(
  optionalEnv("REQUEST_TIMEOUT", "30000"),
  10,
);
// export const BEARER_AUTH_STATE_PATH = path.resolve(process.cwd(), 'storage/bearerAuthState.json');
export const PETSTORE_AUTH_STATE_PATH = path.resolve(
  process.cwd(),
  "storage/petstoreAuthState.json",
);

export function getReqresConfig() {
  return {
    baseUrl: requireEnv("REQRES_BASE_URL"),
    apiKey: requireEnv("REQRES_API_KEY"),
  };
}

// export function getBearerConfig() {
//   return {
//     baseUrl: requireEnv('BEARER_BASE_URL'),
//     username: requireEnv('BEARER_USERNAME'),
//     password: requireEnv('BEARER_PASSWORD'),
//     authEndpoint: optionalEnv('BEARER_AUTH_ENDPOINT', '/auth'),
//   };
// }

export function getPetstoreConfig() {
  return {
    baseUrl: requireEnv("PETSTORE_BASE_URL"),
    tokenEndpoint: optionalEnv("PETSTORE_TOKEN_ENDPOINT", "/oauth/token"),
    clientId: optionalEnv("PETSTORE_CLIENT_ID", "petstore-app"),
    username: requireEnv("PETSTORE_USERNAME"),
    password: requireEnv("PETSTORE_PASSWORD"),
  };
}
