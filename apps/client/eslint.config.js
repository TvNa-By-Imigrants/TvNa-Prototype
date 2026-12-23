import reactConfig from '@repo/eslint-config/react';

export default [
  ...reactConfig,
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/utils.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [{ name: 'cn', message: 'Import cn from "@/lib/utils".' }] },
      ],
    },
  },
];
