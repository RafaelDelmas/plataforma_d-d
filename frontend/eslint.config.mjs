import { defineConfig, globalIgnores } from 'eslint/config';
import regrasDesempenhoNext from 'eslint-config-next/core-web-vitals';
import regrasTypescriptNext from 'eslint-config-next/typescript';

export default defineConfig([
  ...regrasDesempenhoNext,
  ...regrasTypescriptNext,
  globalIgnores(['.next/**', 'next-env.d.ts']),
]);
