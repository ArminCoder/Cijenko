// Expo Metro config for the monorepo. Lets the app bundle @cijenko/core straight
// from its TypeScript source (packages/core/src), the same code the website uses.
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const projectRoot = __dirname
const workspaceRoot = path.resolve(projectRoot, '../..')

const config = getDefaultConfig(projectRoot)

// Watch the whole monorepo so edits in packages/core trigger a reload.
config.watchFolders = [workspaceRoot]

// Resolve modules from the app first, then the hoisted workspace node_modules.
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules'), path.resolve(workspaceRoot, 'node_modules')]

// @cijenko/core exposes ./src/index.ts through the package "exports" map and
// imports its own files with explicit .ts extensions, so honour package exports.
config.resolver.unstable_enablePackageExports = true

module.exports = config
