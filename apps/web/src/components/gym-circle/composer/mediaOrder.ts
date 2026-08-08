/**
 * Move uma mídia de posição no carrossel.
 *
 * A ordem do array **é** a ordem do carrossel: a RPC grava `position` a partir
 * da ordinalidade (`entry.ordinality - 1`), então reordenar aqui não precisa de
 * nenhum campo de posição no cliente nem de mudança no banco.
 *
 * Índices inválidos (fora do intervalo) ou iguais são no-op — durante um
 * arrasto o ponteiro passa por fora da tira o tempo todo, e um índice
 * inventado não pode embaralhar as mídias da pessoa.
 *
 * Puro: devolve um array novo, nunca muta a entrada.
 */
export function moveMediaItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to) return items;
  if (from < 0 || from >= items.length) return items;
  if (to < 0 || to >= items.length) return items;

  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/**
 * Em qual posição o item arrastado cai, dado o X do ponteiro e os centros
 * horizontais das miniaturas.
 *
 * Pura de propósito: em jsdom `getBoundingClientRect` devolve zeros, então a
 * decisão fica aqui (testável) e o componente só mede e repassa.
 *
 * Usa `<` na comparação para que o meio exato do caminho fique na miniatura
 * anterior — com `<=` a posição oscilaria entre duas enquanto o dedo parasse
 * bem no meio.
 */
export function resolveDropIndex(centers: number[], pointerX: number): number {
  if (centers.length === 0) return 0;
  let best = 0;
  let bestDistance = Math.abs(pointerX - centers[0]);
  for (let i = 1; i < centers.length; i++) {
    const distance = Math.abs(pointerX - centers[i]);
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  }
  return best;
}
