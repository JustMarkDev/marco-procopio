import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    ignorePatterns: [
      "node_modules/**",
      "**/node_modules/**",
      "apps/web/.next/**",
      "apps/web/out/**",
    ],
    options: {
      typeAware: true,
    },
  },
  fmt: {
    ignorePatterns: [
      "node_modules/**",
      "**/node_modules/**",
      "apps/web/.next/**",
      "apps/web/out/**",
    ],
    singleQuote: false,
    semi: true,
    sortPackageJson: true,
  },
  test: {
    // Browser E2E specs (Ardia via test:e2e, Playwright via test:e2e:playwright) run outside vitest.
    exclude: ["**/node_modules/**", "**/e2e/**", "apps/web/.next/**"],
  },
  staged: {
    "*.{js,ts,jsx,tsx,vue,svelte,json,jsonc,css,md}": "vp check --fix",
  },
});
