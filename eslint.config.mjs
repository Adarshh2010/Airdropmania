import nextVitals from 'eslint-config-next/core-web-vitals'

const config = [
  ...nextVitals,
  {
    ignores: [
      '.next/**',
      '.git/**',
      '.vscode/**',
      '.env*',
      'node_modules/**',
      'node_modules-*/**',
      '.node_modules-*/**',
      '.pnpm-store/**',
      'out/**',
      'public/**',
      'supabase/**',
      'scratch/**',
      'vendor/**',
      '*.bak',
      '**/*.bak',
      '*.tsbuildinfo',
    ],
  },
  {
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/purity': 'off',
      'react/no-unescaped-entities': 'off',
      '@next/next/no-img-element': 'off',
    },
  },
]

export default config
