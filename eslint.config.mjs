import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-config-prettier';
import regexp from 'eslint-plugin-regexp';

export default [
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mjs'],
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2022,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        process: 'readonly',
        console: 'readonly',
        window: 'readonly',
        document: 'readonly',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // A numeric literal that a double cannot hold silently becomes another
      // number (`9007199254740993` is 9007199254740992 at runtime).
      'no-loss-of-precision': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'storybook-static/**',
      // Build outputs of the consumer-harness example apps under examples/*.
      '**/.next/**',
      'examples/*/dist/**',
    ],
  },
  // Type-aware rules. The project service gives each file the program of the
  // nearest tsconfig.json (the root one, or examples/*/tsconfig.json); the
  // files no tsconfig includes (.storybook/, stories/ and the .mjs scripts)
  // get the default project instead, so they are linted with types too.
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mjs'],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: [
            '*.mjs',
            '.storybook/*.ts',
            'stories/*.tsx',
            'scripts/*.mjs',
            'examples/next-rsc/*.mjs',
          ],
          // How many files may take the default project (8 unless said): the
          // ones above are 9 since scripts/minimum-peers.mjs. Each is small,
          // so the slower lint the option's name warns about is negligible.
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 16,
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // js/missing-await — a promise used where its value was meant: as a
      // condition (`if (isAllowed())` on an async predicate is always true) or
      // spread into an object. That is what `checksConditionals` and
      // `checksSpreads` cover (ALEXANDRIA-85).
      //
      // `checksVoidReturn` is off, as in alexandria-web-application. It reports
      // an async function handed to something that ignores what it returns (a
      // JSX handler, a timer, a listener), and the fix it asks for — wrapping
      // it in `void` — handles no error. Whether a rejection reaches anyone is
      // `no-floating-promises`' question, not this rule's.
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksConditionals: true, checksSpreads: true, checksVoidReturn: false },
      ],

      // A check the types say can never change the outcome is either dead
      // code or a type that lies. A published library is called by code that
      // TypeScript never saw, and its props cross that boundary: where such a
      // check is load-bearing, fix the type or keep the check with an
      // eslint-disable comment that says why.
      '@typescript-eslint/no-unnecessary-condition': 'error',
    },
  },
  // What GitHub Code Quality checked, checked here instead.
  //
  // Code Quality runs CodeQL's JavaScript quality suite — every query tagged
  // `quality` with high or very-high precision — and reports what it finds as
  // review comments that nothing turns red. Each rule below replicates one of
  // those queries, named next to it; most of the rest are the TypeScript
  // compiler's job under `strict`. Same set as alexandria-web-application's
  // `eslint.config.mjs` (tracked as ALEXANDRIA-69 / ALEXANDRIA-70).
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mjs'],
    plugins: { regexp },
    rules: {
      'no-dupe-else-if': 'error', // js/duplicate-condition
      'no-dupe-keys': 'error', // js/duplicate-property
      'no-duplicate-case': 'error', // js/duplicate-switch-case
      'use-isnan': 'error', // js/comparison-with-nan
      'no-self-assign': 'error', // js/redundant-assignment
      'no-self-compare': 'error', // js/redundant-operation
      'no-unreachable': 'error', // js/unreachable-statement
      'no-setter-return': 'error', // js/setter-return
      'no-useless-assignment': 'error', // js/useless-assignment-to-local
      'no-unused-labels': 'error', // js/label-in-switch
      'for-direction': 'error', // js/inconsistent-loop-direction
      'no-template-curly-in-string': 'error', // js/template-syntax-in-string-literal
      'no-constant-condition': 'error', // js/trivial-conditional
      'no-constant-binary-expression': 'error', // js/useless-comparison-test
      'no-empty-character-class': 'error', // js/regex/empty-character-class
      // js/regex/back-reference-before-group, js/regex/unbound-back-reference,
      // js/regex/back-reference-to-negative-lookahead
      'no-useless-backreference': 'error',
      'regexp/no-dupe-characters-character-class': 'error', // js/regex/duplicate-in-character-class
      // js/regex/unmatchable-caret, js/regex/unmatchable-dollar
      'regexp/no-useless-assertions': 'error',
      '@typescript-eslint/no-unused-expressions': 'error', // js/useless-expression
    },
  },
  prettier,
];
