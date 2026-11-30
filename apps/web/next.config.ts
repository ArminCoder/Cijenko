import type { NextConfig } from 'next'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

// Hoisted node_modules live at the monorepo root. Next 16 builds with Turbopack,
// which otherwise picks apps/web as the workspace root and cannot resolve the
// hoisted `next` package ("files outside the workspace root are not compiled").
const monorepoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

const config: NextConfig = {
  // packages/core is TypeScript source shared with the apps
  transpilePackages: ['@cijenko/core'],
  output: 'standalone',
  poweredByHeader: false,
  turbopack: { root: monorepoRoot },
}

export default config
