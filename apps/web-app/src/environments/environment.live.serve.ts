import { environment as env } from './environment.dev.prod';

export const environment = {
  ...env,
  production: false,
};
