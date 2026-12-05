export default [
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: Object.fromEntries(
        [
          'window',
          'document',
          'navigator',
          'localStorage',
          'console',
          'crypto',
          'setTimeout',
          'clearTimeout',
          'AbortController',
          'FormData',
          'File',
          'Blob',
          'Response',
          'URL',
          'URLSearchParams',
          'ResizeObserver',
          'fetch',
          'performance',
          'requestAnimationFrame',
          'cancelAnimationFrame',
        ].map((name) => [name, 'readonly'])
      ),
    },
    rules: {
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
    },
  },
];
