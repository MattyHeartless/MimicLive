import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
// Full page navigation deliberately uses static, precached documents, also offline.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@next/next/no-html-link-for-pages": "off",
      "@next/next/no-location-assign-relative-destination": "off",
    },
  },
  globalIgnores([
    "out/**",
    ".next/**",
    ".taste-skill/**",
    "test-results/**",
    "playwright-report/**",
  ]),
]);
