export function getEnv(baseUrl: string) {
  const normalized = baseUrl.replace(/\/$/, '');
  return {
    apiURL: `${normalized}/api/v1`,
    authURL: `${normalized}/api/v1/auth`,
    // Local dev serves admin on :4300; socket.io must hit the API directly.
    realtimeURL: normalized
      ? `${normalized}/realtime`
      : 'http://localhost:3000/realtime',
  };
}
