import { environment as env } from './environment.local.prod';

export const environment = {
  ...env,
  production: false,
};
