import { getEnv } from './environment.base';

const baseUrl = '';

export const environment = {
  ...getEnv(baseUrl),
  production: false,
};
