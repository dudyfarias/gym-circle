"use client";

import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Images,
  MousePointer2,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslation } from "react-i18next";
import { useGymCircleServices } from "@gym-circle/core/hooks";
import { BrandMark } from "./design-system/BrandMark";
import {
  ANNOUNCEMENTS,
  isAnnouncementDismissedLocally,
  persistAnnouncementDismissal,
  selectPendingAnnouncement,
} from "./social/announcements";

type AnnouncementOverlayProps = {
  currentUserId: string | null | undefined;
  /** `profiles.contextual_hints_seen`. undefined = ainda carregando. */
  seen: Record<string, string> | undefined;
};

const EMPTY_SLIDES: NonNullable<(typeof ANNOUNCEMENTS)[number]["slides"]> = [];

function subscribeToAnnouncementStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function announcementStorageSnapshot(userId: string | null | undefined) {
  if (!userId) return "";
  return ANNOUNCEMENTS.filter((announcement) =>
    isAnnouncementDismissedLocally(
      window.localStorage,
      userId,
      announcement.id,
    ),
  )
    .map((announcement) => announcement.id)
    .join("\u001f");
}

function persistAndSyncDismissal(
  userId: string,
  announcementId: string,
  markSeen: (userId: string, hintId: string) => Promise<unknown>,
  closeForUser: (userId: string) => void,
) {
  // Primeiro fecha e persiste localmente; o sync cross-device vem depois.
  persistAnnouncementDismissal(
    window.localStorage,
    userId,
    announcementId,
  );
  closeForUser(userId);

  void markSeen(userId, announcementId).catch(() => {
    // Best-effort cross-device. O aparelho atual já persistiu o dismiss.
  });
}

/**
 * Comunicado pontual, mostrado uma vez por pessoa ao abrir o app.
 *
 * O "já vi" tem persistência dupla:
 * - localStorage por conta, gravado antes de fechar, para funcionar offline;
 * - profiles.contextual_hints_seen, para sincronizar entre aparelhos.
 *
 * Um comunicado novo recebe outro ID e pode aparecer normalmente. Fechar um
 * aviso nunca esconde o mesmo conteúdo para outra conta no mesmo aparelho.
 */
export function AnnouncementOverlay({
  currentUserId,
  seen,
}: AnnouncementOverlayProps) {
  const { t } = useTranslation();
  const services = useGymCircleServices();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [closedForUserId, setClosedForUserId] = useState<string | null>(null);
  const [slideNavigation, setSlideNavigation] = useState({
    announcementId: "",
    index: 0,
  });
  const [failedImages, setFailedImages] = useState<Set<string>>(
    () => new Set(),
  );

  const localDismissalSnapshot = useSyncExternalStore(
    subscribeToAnnouncementStorage,
    () => announcementStorageSnapshot(currentUserId),
    () => null,
  );

  // Só decidimos o que mostrar depois de ler tanto o perfil quanto o storage
  // da conta atual. Isso evita flash e vazamento de estado ao trocar de conta.
  const locallySeen =
    localDismissalSnapshot === null
      ? undefined
      : new Set(
          localDismissalSnapshot
            ? localDismissalSnapshot.split("\u001f")
            : [],
        );
  const pending = locallySeen
    ? selectPendingAnnouncement(ANNOUNCEMENTS, seen, locallySeen)
    : null;
  const announcement =
    closedForUserId === currentUserId ? null : pending;
  const announcementId = announcement?.id ?? "";
  const slides = announcement?.slides ?? EMPTY_SLIDES;
  const slideIndex =
    slideNavigation.announcementId === announcementId
      ? slideNavigation.index
      : 0;
  const slide = slides[slideIndex] ?? null;
  const isLastSlide = slides.length === 0 || slideIndex === slides.length - 1;
  const markContextualHintSeen = services.profiles.markContextualHintSeen;

  function dismiss() {
    if (!announcementId || !currentUserId) return;
    persistAndSyncDismissal(
      currentUserId,
      announcementId,
      markContextualHintSeen,
      setClosedForUserId,
    );
  }

  useEffect(() => {
    if (!announcementId) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = requestAnimationFrame(() => closeButtonRef.current?.focus());

    return () => {
      cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [announcementId]);

  useEffect(() => {
    if (!announcementId) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (currentUserId) {
          persistAndSyncDismissal(
            currentUserId,
            announcementId,
            markContextualHintSeen,
            setClosedForUserId,
          );
        }
        return;
      }

      if (event.key === "ArrowRight" && slideIndex < slides.length - 1) {
        setSlideNavigation({
          announcementId,
          index: slideIndex + 1,
        });
        return;
      }

      if (event.key === "ArrowLeft" && slideIndex > 0) {
        setSlideNavigation({
          announcementId,
          index: slideIndex - 1,
        });
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [
    announcementId,
    currentUserId,
    markContextualHintSeen,
    slideIndex,
    slides.length,
  ]);

  if (!announcement || !currentUserId) return null;

  const titleId = "gc-announcement-title";
  const descriptionId = slide
    ? `gc-announcement-${slide.id}-description`
    : "gc-announcement-description";

  return (
    <div
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      aria-modal="true"
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/78 px-4 py-[max(16px,var(--gc-safe-top))] backdrop-blur-md"
      role="dialog"
    >
      <div
        className="relative max-h-[calc(100dvh-32px)] w-full max-w-[390px] overscroll-contain overflow-y-auto rounded-[28px] border border-white/[0.09] bg-[#0d1012] px-5 pb-5 pt-5 shadow-[0_24px_80px_rgba(0,0,0,0.66)]"
        ref={dialogRef}
      >
        <button
          aria-label={t("announcements.closeAria")}
          className="gc-pressable sticky top-0 z-10 ml-auto -mb-11 grid size-11 place-items-center rounded-full border border-white/[0.07] bg-black/65 text-white/72 backdrop-blur-md"
          onClick={dismiss}
          ref={closeButtonRef}
          type="button"
        >
          <X size={18} strokeWidth={2.5} />
        </button>

        <div className="flex items-center gap-2.5 pr-12">
          <BrandMark size={28} />
          {announcement.eyebrowKey ? (
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--gc-brand)]">
              {t(announcement.eyebrowKey)}
            </p>
          ) : null}
        </div>

        <h2
          className="mt-3 pr-10 text-[22px] font-black leading-[1.08] text-white"
          id={titleId}
        >
          {t(announcement.titleKey)}
        </h2>

        {slide ? (
          <div
            aria-live="polite"
            className="gc-announcement-slide"
            key={slide.id}
          >
            <div className="relative mt-4 aspect-[340/292] overflow-hidden rounded-[20px] border border-white/[0.08] bg-black/34">
              {failedImages.has(slide.id) ? (
                <div className="grid h-full place-items-center px-8 text-center">
                  <div>
                    <Images
                      className="mx-auto text-[var(--gc-brand)]"
                      size={30}
                    />
                    <p className="mt-3 text-[12px] font-bold leading-5 text-white/52">
                      {t("announcements.imageFallback")}
                    </p>
                  </div>
                </div>
              ) : (
                <Image
                  alt={t(slide.imageAltKey)}
                  className="object-contain"
                  fill
                  onError={() =>
                    setFailedImages((current) =>
                      new Set(current).add(slide.id),
                    )
                  }
                  priority={slideIndex === 0}
                  sizes="(max-width: 430px) calc(100vw - 72px), 350px"
                  src={slide.imageSrc}
                />
              )}

              {slide.animation === "caption-focus" ? (
                <span
                  aria-hidden="true"
                  className="gc-announcement-caption-focus pointer-events-none absolute left-[49%] top-[5%] h-[14%] w-[46%] rounded-full border-2 border-[var(--gc-brand)] shadow-[0_0_20px_rgba(138,247,255,0.55)]"
                />
              ) : null}

              {slide.animation === "media-reorder" ? (
                <div
                  aria-hidden="true"
                  className="gc-announcement-reorder-ghost pointer-events-none absolute left-[64%] top-[33%] grid size-12 place-items-center rounded-[12px] border-2 border-white bg-[linear-gradient(145deg,#a3ff62,#17371f)] text-[10px] font-black text-white shadow-[0_12px_28px_rgba(0,0,0,0.68)]"
                >
                  03
                  <MousePointer2
                    className="absolute -bottom-3 -right-3 text-[var(--gc-brand)] drop-shadow-[0_3px_6px_rgba(0,0,0,0.8)]"
                    fill="currentColor"
                    size={22}
                  />
                </div>
              ) : null}
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] font-black uppercase tracking-[0.13em] text-white/38">
                  {t("announcements.step", {
                    current: slideIndex + 1,
                    total: slides.length,
                  })}
                </p>
                <div
                  aria-hidden="true"
                  className="flex items-center gap-1.5"
                >
                  {slides.map((item, index) => (
                    <span
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        index === slideIndex
                          ? "w-6 bg-[var(--gc-brand)]"
                          : "w-1.5 bg-white/18"
                      }`}
                      key={item.id}
                    />
                  ))}
                </div>
              </div>

              <h3 className="mt-2 text-[17px] font-black leading-tight text-white">
                {t(slide.titleKey)}
              </h3>
              <p
                className="mt-2 text-[13px] font-semibold leading-[1.5] text-white/60"
                id={descriptionId}
              >
                {t(slide.bodyKey)}
              </p>
            </div>
          </div>
        ) : announcement.bodyKey ? (
          <p
            className="mt-3 text-[13.5px] font-semibold leading-relaxed text-white/64"
            id={descriptionId}
          >
            {t(announcement.bodyKey)}
          </p>
        ) : null}

        <div className="mt-5 flex gap-2.5">
          {slideIndex > 0 ? (
            <button
              aria-label={t("announcements.previous")}
              className="gc-pressable grid size-12 shrink-0 place-items-center rounded-full border border-white/[0.09] bg-white/[0.045] text-white/70"
              onClick={() =>
                setSlideNavigation({
                  announcementId,
                  index: Math.max(0, slideIndex - 1),
                })
              }
              type="button"
            >
              <ChevronLeft size={19} strokeWidth={2.6} />
            </button>
          ) : null}

          <button
            className="gc-pressable flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--gc-brand)] px-5 text-[13px] font-black text-[var(--gc-brand-ink)]"
            onClick={() => {
              if (isLastSlide) {
                dismiss();
                return;
              }
              setSlideNavigation({
                announcementId,
                index: Math.min(slides.length - 1, slideIndex + 1),
              });
            }}
            type="button"
          >
            {t(isLastSlide ? "announcements.gotIt" : "announcements.next")}
            {!isLastSlide ? (
              <ChevronRight size={17} strokeWidth={2.6} />
            ) : null}
          </button>
        </div>

        <style jsx>{`
          .gc-announcement-slide {
            animation: gc-announcement-slide-in 260ms
              cubic-bezier(0.16, 1, 0.3, 1) both;
          }

          .gc-announcement-caption-focus {
            animation: gc-announcement-caption-focus 1.35s ease-out 260ms 1
              both;
          }

          .gc-announcement-reorder-ghost {
            animation: gc-announcement-reorder 2.1s
              cubic-bezier(0.16, 1, 0.3, 1) 320ms 1 both;
          }

          @keyframes gc-announcement-slide-in {
            from {
              opacity: 0;
              transform: translate3d(10px, 0, 0);
            }
            to {
              opacity: 1;
              transform: translate3d(0, 0, 0);
            }
          }

          @keyframes gc-announcement-caption-focus {
            0% {
              opacity: 0;
              transform: scale(0.94);
            }
            35%,
            72% {
              opacity: 1;
              transform: scale(1.02);
            }
            100% {
              opacity: 0.6;
              transform: scale(1);
            }
          }

          @keyframes gc-announcement-reorder {
            0%,
            16% {
              transform: translate3d(0, 0, 0) scale(1);
            }
            34% {
              transform: translate3d(0, -8px, 0) scale(1.07);
            }
            78%,
            100% {
              transform: translate3d(-128px, -8px, 0) scale(1.07);
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .gc-announcement-slide,
            .gc-announcement-caption-focus,
            .gc-announcement-reorder-ghost {
              animation: none;
            }

            .gc-announcement-caption-focus {
              opacity: 0.6;
            }

            .gc-announcement-reorder-ghost {
              transform: translate3d(-128px, -8px, 0) scale(1.07);
            }
          }
        `}</style>
      </div>
    </div>
  );
}
