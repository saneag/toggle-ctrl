const prefix = "toggle-ctrl:v1:";

export const storageKeys = {
  anonymous: `${prefix}anon`,
  environment: (keyId: string) => `${prefix}env:${keyId}`,
  corner: `${prefix}devtools-corner`,
  cache: (environmentId: string, userHash: string) => `${prefix}cache:${environmentId}:${userHash}`,
  overrides: (environmentId: string | undefined) =>
    `${prefix}overrides:${environmentId ?? "local"}`,
  rules: (keyId: string) => `${prefix}rules:${keyId}`,
};
