import nx from '@nx/eslint-plugin';
import angular from 'angular-eslint';

const angularSources = ['apps/account-frontend/src', 'libs/account-privacy/src', 'libs/cookie-banner/src/angular'];

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: ['**/.angular', '**/dist', '**/out-tsc', '**/storybook-static'],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints: [
            {
              sourceTag: '*',
              onlyDependOnLibsWithTags: ['*'],
            },
          ],
        },
      ],
    },
  },
  {
    files: angularSources.map((directory) => `${directory}/**/*.ts`),
    plugins: { '@angular-eslint': angular.tsPlugin },
    processor: angular.createProcessor(),
    rules: {
      '@angular-eslint/prefer-standalone': ['error', { allowExplicitStandalone: false }],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/prefer-inject': 'error',
      '@angular-eslint/prefer-signals': [
        'error',
        {
          preferReadonlySignalProperties: false,
          preferQuerySignals: false,
        },
      ],
      '@angular-eslint/prefer-output-emitter-ref': 'error',
      '@angular-eslint/use-injectable-provided-in': ['error', { allowProvidedInNull: true }],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@angular/core',
              importNames: ['NgModule'],
              message: 'Use standalone declarations.',
            },
          ],
        },
      ],
    },
  },
  {
    files: angularSources.map((directory) => `${directory}/**/*.html`),
    languageOptions: { parser: angular.templateParser },
    plugins: { '@angular-eslint/template': angular.templatePlugin },
    rules: {
      '@angular-eslint/template/prefer-control-flow': 'error',
      '@angular-eslint/template/prefer-class-binding': 'error',
      '@angular-eslint/template/prefer-style-binding': 'error',
    },
  },
];
