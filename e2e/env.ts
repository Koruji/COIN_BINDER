export const CI = Boolean(process.env.CI);
export const API_URL = `http://localhost:${CI ? 3000 : 3100}`;
export const CLIENT_URL = "http://localhost:8082";
export const CLIENT_HTTPS_URL = "https://localhost:8443";
