import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const engines = ['math', 'curriculum', 'pedagogy', 'adaptive', 'analytics', 'storage'];
const forbiddenFromEngines = ['**/ui/**', '**/app/**'];

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'dev-dist/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...engines.map((e) => ({
    files: [`src/${e}/**/*.ts`],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-imports': ['error', { patterns: forbiddenFromEngines }],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Inject an Rng instead.' },
        { object: 'Date', property: 'now', message: 'Inject a Clock instead.' },
      ],
    },
  })),
);
