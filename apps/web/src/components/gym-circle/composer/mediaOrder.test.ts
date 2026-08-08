import { describe, expect, it } from "vitest";
import { moveMediaItem, resolveDropIndex } from "./mediaOrder";

const list = ["a", "b", "c", "d"];

describe("moveMediaItem", () => {
  it("move para frente", () => {
    expect(moveMediaItem(list, 0, 2)).toEqual(["b", "c", "a", "d"]);
  });

  it("move para trás", () => {
    expect(moveMediaItem(list, 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("mesma posição é no-op", () => {
    expect(moveMediaItem(list, 1, 1)).toEqual(list);
  });

  it("índices fora do intervalo são no-op", () => {
    expect(moveMediaItem(list, -1, 2)).toEqual(list);
    expect(moveMediaItem(list, 0, 9)).toEqual(list);
    expect(moveMediaItem(list, 9, 0)).toEqual(list);
  });

  it("não muta o array original", () => {
    const original = [...list];
    moveMediaItem(list, 0, 3);
    expect(list).toEqual(original);
  });

  it("mover a última para o começo troca a capa", () => {
    // A 1a mídia vira posts.image_url — a capa no feed e na grade do perfil.
    expect(moveMediaItem(list, 3, 0)[0]).toBe("d");
  });
});

describe("resolveDropIndex", () => {
  // Centros de 4 miniaturas de 56px espaçadas 8px, começando em x=20.
  const centers = [48, 112, 176, 240];

  it("escolhe a miniatura mais próxima do ponteiro", () => {
    expect(resolveDropIndex(centers, 50)).toBe(0);
    expect(resolveDropIndex(centers, 115)).toBe(1);
    expect(resolveDropIndex(centers, 238)).toBe(3);
  });

  it("no meio exato do caminho, fica na anterior (sem oscilar)", () => {
    expect(resolveDropIndex(centers, 80)).toBe(0);
  });

  it("ponteiro antes do início cai na primeira", () => {
    expect(resolveDropIndex(centers, -500)).toBe(0);
  });

  it("ponteiro depois do fim cai na última", () => {
    expect(resolveDropIndex(centers, 9999)).toBe(3);
  });

  it("lista vazia devolve 0", () => {
    expect(resolveDropIndex([], 100)).toBe(0);
  });
});
