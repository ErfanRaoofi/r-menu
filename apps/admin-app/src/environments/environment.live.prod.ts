import { getEnv } from './environment.base';

const baseUrl = 'https://avaclub.ae';

export const environment = {
  ...getEnv(baseUrl),
  production: true,
};
