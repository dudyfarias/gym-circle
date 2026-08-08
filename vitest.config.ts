import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    // Ambiente `node` continua sendo o padrão: os testes de lógica pura (a
    // grande maioria) não precisam de DOM e ficam bem mais rápidos sem ele.
    // Testes de componente declaram jsdom por arquivo, com o docblock
    // `@vitest-environment jsdom` no topo (o antigo environmentMatchGlobs foi
    // removido no Vitest 4).
    setupFiles: ["./vitest.setup.ts"],
    exclude: [
      "**/node_modules/**",
      "**/.git/**",
      "**/.claude/**",
      "**/.next/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      // Harness isolado usa `node:test` para não depender do app/Vitest.
      // Ele é validado por `node --test scripts/places-benchmark/*.test.mjs`.
      "**/scripts/places-benchmark/**/*.test.mjs",
    ],
  },
});
