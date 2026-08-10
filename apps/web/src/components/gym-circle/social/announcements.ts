/**
 * Comunicados do app — avisos pontuais mostrados uma única vez por pessoa.
 *
 * Reusa `profiles.contextual_hints_seen` (Sprint 7C.1) para sincronizar o
 * "já vi" entre aparelhos e também grava um fallback local por conta. Assim,
 * falhas momentâneas/offline não fazem o aviso reaparecer no mesmo aparelho.
 *
 * Para publicar um comunicado novo: acrescente uma entrada aqui com um `id`
 * NOVO e as chaves de i18n. Nunca reaproveite um `id` já publicado — quem já
 * dispensou o antigo não veria o novo.
 */
export type Announcement = {
  /** Vira a chave em contextual_hints_seen. Imutável depois de publicado. */
  id: string;
  titleKey: string;
  bodyKey?: string;
  eyebrowKey?: string;
  slides?: AnnouncementSlide[];
};

export type AnnouncementSlide = {
  id: string;
  titleKey: string;
  bodyKey: string;
  imageSrc: string;
  imageAltKey: string;
  animation?: "caption-focus" | "media-reorder";
};

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: "announcement.2026-08-10.media-carousel-captions-order.release-1",
    eyebrowKey: "announcements.mediaCarousel.eyebrow",
    titleKey: "announcements.mediaCarousel.title",
    slides: [
      {
        id: "captions-per-media",
        titleKey: "announcements.mediaCarousel.captions.title",
        bodyKey: "announcements.mediaCarousel.captions.body",
        imageSrc:
          "/announcements/media-carousel/captions-per-media.webp",
        imageAltKey: "announcements.mediaCarousel.captions.imageAlt",
        animation: "caption-focus",
      },
      {
        id: "reorder-media",
        titleKey: "announcements.mediaCarousel.reorder.title",
        bodyKey: "announcements.mediaCarousel.reorder.body",
        imageSrc: "/announcements/media-carousel/reorder-media.webp",
        imageAltKey: "announcements.mediaCarousel.reorder.imageAlt",
        animation: "media-reorder",
      },
    ],
  },
];

const ANNOUNCEMENT_STORAGE_PREFIX = "gc-announcement-dismissed-v1";

export type AnnouncementStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * A chave inclui a conta. Em aparelhos compartilhados, dispensar um aviso no
 * usuário A nunca esconde o mesmo aviso do usuário B.
 */
export function announcementDismissalStorageKey(
  userId: string,
  announcementId: string,
): string {
  return `${ANNOUNCEMENT_STORAGE_PREFIX}:${encodeURIComponent(userId)}:${encodeURIComponent(announcementId)}`;
}

export function isAnnouncementDismissedLocally(
  storage: Pick<AnnouncementStorage, "getItem">,
  userId: string,
  announcementId: string,
): boolean {
  try {
    return (
      storage.getItem(
        announcementDismissalStorageKey(userId, announcementId),
      ) === "true"
    );
  } catch {
    return false;
  }
}

export function persistAnnouncementDismissal(
  storage: Pick<AnnouncementStorage, "setItem">,
  userId: string,
  announcementId: string,
): boolean {
  try {
    storage.setItem(
      announcementDismissalStorageKey(userId, announcementId),
      "true",
    );
    return true;
  } catch {
    // O banco ainda pode salvar a dispensa. Nunca bloqueamos o fechamento.
    return false;
  }
}

/**
 * Primeiro comunicado ainda não visto, na ordem em que foram declarados.
 * Devolve null quando não há nada pendente — inclusive quando o mapa de
 * "vistos" ainda não carregou, para não piscar o comunicado e marcá-lo como
 * visto antes de a pessoa ter chance de ler.
 */
export function selectPendingAnnouncement(
  announcements: Announcement[],
  seen: Record<string, string> | undefined,
  locallySeen?: ReadonlySet<string>,
): Announcement | null {
  if (!seen) return null;
  return (
    announcements.find(
      (item) => !seen[item.id] && !locallySeen?.has(item.id),
    ) ?? null
  );
}
