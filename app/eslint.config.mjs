import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // vendored Draco decoder (three.js), not our code
    "public/draco/**",
  ]),
  {
    // three.js objects (materials, vectors, instanced meshes) are created once and mutated every frame by design
    files: ["src/game/**/*.tsx"],
    rules: { "react-hooks/immutability": "off" },
  },
]);

export default eslintConfig;
