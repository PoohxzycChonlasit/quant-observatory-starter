import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([".next/**", ".next-qo-dev/**", ".next-qo-full-web/**", ".next-ux001/**", ".qo-runtime/**", "out/**", "build/**", "next-env.d.ts"]),
]);
