export function getEnv(baseUrl: string) {
  const normalized = baseUrl.replace(/\/$/, '');
  return {
    apiURL: `${normalized}/api/v1`,
    authURL: `${normalized}/api/v1/auth`,
  };
}
