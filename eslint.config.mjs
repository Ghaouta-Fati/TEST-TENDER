import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores([
    '**/node_modules/**',
    '**/dist/**',
    '**/build/**',
    '**/.next/**',
    '**/coverage/**',
    '**/generated/**',
    '**/*.min.js',
    '**/eslint.config.mjs',
  ]),
  {
    rules: {
      // Base rules for root-level and shared packages
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',
      'no-unused-vars': 'off',
    },
  },
]);
