module.exports = {
  preset: "jest-expo",
  setupFiles: ["<rootDir>/jest.integration.setup.js"],
  moduleNameMapper: {
    "^bootstrap-icons/icons/.+[.]svg$": "<rootDir>/jest.svg-stub.js",
  },
  testMatch: ["<rootDir>/tests/integration/**/*.test.{ts,tsx}"],
};
