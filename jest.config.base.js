/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  verbose: true,
  // This helps Jest find files in a monorepo
  moduleDirectories: ['node_modules', 'src'],
};
