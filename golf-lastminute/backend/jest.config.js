module.exports = {
  testEnvironment: 'node',
  testMatch:       ['**/__tests__/**/*.test.js'],
  testTimeout:     15000,
  setupFilesAfterFramework: [],
  verbose: true,
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/__tests__/**',
    '!src/workers/**',
  ],
};
