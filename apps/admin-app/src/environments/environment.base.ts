export function getEnv(baseUrl: string) {
  const environment = {
    authURL: `${baseUrl}/auth`,
    secUrl: `${baseUrl}/sec`,
    clubURL: `${baseUrl}/club/api/v1`,
    redirectUrl: `${baseUrl}/club/redirect`,
  };
  return environment;
}
