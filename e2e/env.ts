export const CI = Boolean(process.env.CI);
export const API_URL = `http://localhost:${CI ? 3000 : 3100}`;
