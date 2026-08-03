import { getEnv } from './environment.base';

const baseUrl = 'https://devapi.tebsalam.com';

export const environment = {
  ...getEnv(baseUrl),
  production: true,
};
