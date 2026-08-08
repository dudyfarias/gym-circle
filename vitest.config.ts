import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Sem isto o vitest resolve react e react-dom por caminhos diferentes
  // (ESM/CJS) e todo componente com hook falha com "Invalid hook call",
  // mesmo havendo uma única cópia instalada.
  resolve: { dedupe: ["react", "react-dom"] },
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
