// ESLint set-up from the Expo documentation (flat config, "Using ESLint" guide).
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', '.bench/*', '.verify/*', '.expo/*', 'node_modules/*', 'docs/*', 'tools/audio/*']),
  expoConfig,
]);
