import type { NextConfig } from 'next'

const config: NextConfig = {
  // packages/core is TypeScript source shared with the apps
  transpilePackages: ['@cijenko/core'],
  output: 'standalone',
  poweredByHeader: false,
}

export default config
