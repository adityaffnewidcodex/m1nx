let currentAdminToken: string | null = null;

export function getAdminSessionToken(): string | null {
  return currentAdminToken;
}

export function setAdminSessionToken(token: string | null): void {
  currentAdminToken = token;
}

export function clearAdminSessionToken(): void {
  currentAdminToken = null;
}
