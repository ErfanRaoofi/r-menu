import { getEnv } from './environment.base';

const baseUrl = 'https://api.example.com';

export const environment = {
  ...getEnv(baseUrl),
  production: true,
};
