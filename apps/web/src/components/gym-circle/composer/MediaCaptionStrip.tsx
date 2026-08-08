"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { resolveDropIndex } from "./mediaOrder";

export const MEDIA_CAPTION_MAX = 300;

type StripMedia = {
  imageUrl: string;
  mediaType?: string | null;
  thumbnailUrl?: string | null;
  posterUrl?: string | null;
};

type MediaCaptionStripProps = {
  media: StripMedia[];
  /** Legendas por URL da mídia — a mesma chave que o banco usa. */
  captions: Record<string, string>;
  activeIndex: number;
  /** Quando falso, a tira só reordena (modo "legenda única"). */
  captionsEnabled: boolean;
  onActiveIndexChange: (index: number) => void;
  onCaptionChange: (mediaKey: string, caption: string) => void;
  onReorder: (from: number, to: number) => void;
};

/**
 * Gerenciador de mídia do composer: reordenar sempre, editar legenda quando o
 * modo "várias legendas" está ligado.
 *
 * Chaveado por URL, não por índice — é a mesma chave que `post_media_caption`
 * usa, então reordenar não desloca legenda nenhuma.
 *
 * As setas ‹ › existem porque arrastar sozinho exclui quem usa leitor de tela
 * ou tem dificuldade motora.
 */
export function MediaCaptionStrip({
  media,
  captions,
  activeIndex,
  captionsEnabled,
  onActiveIndexChange,
  onCaptionChange,
  onReorder,
}: MediaCaptionStripProps) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const thumbRefs = useRef<Array<HTMLDivElement | null>>([]);
  // Um arrasto termina em pointerup, que também dispara click. Sem esta
  // trava, soltar a miniatura no lugar novo TAMBÉM trocaria a legenda em
  // edição — dois efeitos para um gesto só.
  const suppressClick = useRef(false);

  function centers() {
    return thumbRefs.current.map((el) => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
  }

  function handlePointerDown(index: number, event: React.PointerEvent) {
    // Só arrasto primário: um clique com o botão direito não deve pegar.
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragFrom(index);
    setDragOver(index);
  }

  function handlePointerMove(event: React.PointerEvent) {
    if (dragFrom === null) return;
    const target = resolveDropIndex(centers(), event.clientX);
    if (target !== dragOver) setDragOver(target);
    if (target !== dragFrom) suppressClick.current = true;
  }

  function handlePointerUp() {
    if (dragFrom !== null && dragOver !== null && dragOver !== dragFrom) {
      onReorder(dragFrom, dragOver);
    }
    setDragFrom(null);
    setDragOver(null);
  }

  // Com uma mídia só não há carrossel: nada para ordenar nem para legendar
  // por card.
  if (media.length < 2) return null;

  const active = media[activeIndex] ?? media[0];
  const activeCaption = captions[active.imageUrl] ?? "";

  return (
    <div className="mt-3">
      <div className="gc-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {media.map((item, index) => {
          const hasCaption = Boolean((captions[item.imageUrl] ?? "").trim());
          const isActive = index === activeIndex;
          return (
            <div
              className={`shrink-0 transition-opacity ${
                dragFrom === index ? "opacity-40" : ""
              }`}
              key={`${item.imageUrl}-${index}`}
              ref={(el) => {
                thumbRefs.current[index] = el;
              }}
            >
              <button
                aria-current={isActive ? "true" : undefined}
                aria-label={`mídia ${index + 1} de ${media.length}, ${
                  hasCaption ? "com legenda" : "sem legenda"
                }`}
                className={`gc-pressable relative block size-14 touch-none overflow-hidden rounded-[12px] border-2 ${
                  dragOver === index && dragFrom !== null && dragFrom !== index
                    ? "border-white"
                    : isActive
                      ? "border-[var(--gc-brand)]"
                      : "border-white/10"
                }`}
                onClick={() => {
                  // Soltar após arrastar não deve também trocar a seleção.
                  if (suppressClick.current) {
                    suppressClick.current = false;
                    return;
                  }
                  onActiveIndexChange(index);
                }}
                onPointerCancel={handlePointerUp}
                onPointerDown={(event) => handlePointerDown(index, event)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                type="button"
              >
                <Image
                  alt=""
                  className="object-cover"
                  fill
                  sizes="56px"
                  src={item.posterUrl ?? item.thumbnailUrl ?? item.imageUrl}
                />
                {hasCaption ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-1 top-1 size-2 rounded-full bg-[var(--gc-brand)]"
                  />
                ) : null}
              </button>

              <div className="mt-1 flex items-center justify-center gap-0.5">
                <button
                  aria-label={`recuar mídia ${index + 1}`}
                  className="gc-pressable grid size-6 place-items-center rounded-full bg-white/[0.06] text-white/60 disabled:opacity-25"
                  disabled={index === 0}
                  onClick={() => onReorder(index, index - 1)}
                  type="button"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  aria-label={`avançar mídia ${index + 1}`}
                  className="gc-pressable grid size-6 place-items-center rounded-full bg-white/[0.06] text-white/60 disabled:opacity-25"
                  disabled={index === media.length - 1}
                  onClick={() => onReorder(index, index + 1)}
                  type="button"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {captionsEnabled ? (
        <div className="mt-2">
          <textarea
            className="min-h-16 w-full resize-none rounded-[16px] border border-white/[0.08] bg-white/[0.055] px-4 py-3 text-[13px] font-semibold text-white outline-none"
            maxLength={MEDIA_CAPTION_MAX}
            onChange={(event) =>
              onCaptionChange(active.imageUrl, event.target.value)
            }
            placeholder="Escreva a legenda desta foto…"
            value={activeCaption}
          />
          <p className="mt-1 text-right text-[10.5px] font-bold text-white/40">
            {activeIndex + 1} de {media.length} ·{" "}
            {activeCaption.length}/{MEDIA_CAPTION_MAX}
          </p>
        </div>
      ) : null}
    </div>
  );
}
