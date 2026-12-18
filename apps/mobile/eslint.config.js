// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*'] },
  {
    // The live-workout clock, GPS tracking and toasts read refs on purpose (values that change many
    // times per second without re-rendering), and forms are hydrated from fetched data in effects.
    // Kept as warnings so they stay visible without blocking.
    rules: { 'react-hooks/refs': 'warn', 'react-hooks/set-state-in-effect': 'warn' },
  },
]);
