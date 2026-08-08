import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Desmonta a árvore entre testes: sem isso um `getByRole` encontraria
// elementos deixados pelo teste anterior.
afterEach(() => {
  cleanup();
});
