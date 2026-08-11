import { getEnv } from './environment.base';

const baseUrl = 'https://devapi.example.com';

export const environment = {
  ...getEnv(baseUrl),
  production: true,
};
