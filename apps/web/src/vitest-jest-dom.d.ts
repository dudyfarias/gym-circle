/**
 * Os matchers do jest-dom (toBeInTheDocument, toBeDisabled, ...) são
 * registrados em tempo de execução pelo `vitest.setup.ts` da raiz — que está
 * fora do tsconfig deste app. Este import traz só as DECLARAÇÕES de tipo,
 * para o tsc enxergar os matchers nos testes de componente.
 */
import "@testing-library/jest-dom/vitest";
