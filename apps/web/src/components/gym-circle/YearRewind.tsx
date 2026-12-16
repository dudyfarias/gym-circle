"use client";

import { ArrowUpRight, Download, Share2, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGymCircleServices } from "@gym-circle/core/hooks";
import { getSportLocalizedName } from "@gym-circle/core/domain";
import { useAndroidBackButton } from "./native/useAndroidBackButton";
import { AvatarConsistencyRings } from "./design-system/AvatarConsistencyRings";
import { BrandMark } from "./design-system/BrandMark";
import {
  buildAnnualRewind, GYM_CIRCLE_INSTAGRAM, GYM_CIRCLE_INSTAGRAM_URL,
  loadAnnualRewindHistory, REWIND_YEAR, type RewindHistory,
} from "./social/annualRewind";
import { buildConsistencyRings } from "./social/streak";
import type { EnrichedUser } from "./social/types";

type Rewind = ReturnType<typeof buildAnnualRewind>;
type Content = {
  title: string;
  days: string;
  streak: string;
  streakDays: string;
  sport: string;
  favorite: string;
  through: string;
  next: string;
};

export function YearRewind({
  user, through, onClose, demoHistory,
}: {
  user: EnrichedUser;
  through: string;
  onClose: () => void;
  demoHistory?: RewindHistory;
}) {
  const { client } = useGymCircleServices();
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const avatar = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ history: RewindHistory } | { error: true }>();
  const [loadedAvatar, setLoadedAvatar] = useState<{ original: string | null; url: string }>();
  const [exported, setExported] = useState<{ key: string; file: File }>();
  const [shareError, setShareError] = useState(false);
  const [sharing, setSharing] = useState(false);

  useAndroidBackButton(() => {
    onClose();
    return true;
  });

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (demoHistory) return;
    const controller = new AbortController();
    void loadAnnualRewindHistory(client, user.id, through, controller.signal)
      .then((history) => {
        if (!controller.signal.aborted) setResult({ history });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ error: true });
      });
    return () => controller.abort();
  }, [attempt, client, demoHistory, through, user.id]);

  const history = demoHistory ?? (result && "history" in result ? result.history : undefined);
  const recap = useMemo(() => history ? buildAnnualRewind(history, through) : null, [history, through]);
  const content = useMemo<Content | null>(() => {
    if (!recap) return null;
    return {
      title: t("rewind.title", { year: REWIND_YEAR }),
      days: t("rewind.days", { count: recap.trainedDays }),
      streak: t("rewind.streak"),
      streakDays: t("rewind.streakDays", { count: recap.longestStreak }),
      sport: t("rewind.sport"),
      favorite: recap.favorite?.sportId
        ? getSportLocalizedName(recap.favorite.sportId, i18n.language)
        : recap.favorite?.name ?? t("rewind.noSport"),
      through: t("rewind.through", { date: new Intl.DateTimeFormat(i18n.language, {
        day: "numeric", month: "short", year: "numeric",
      }).format(recap.asOf) }),
      next: t("rewind.next", { year: REWIND_YEAR + 1 }),
    };
  }, [i18n.language, recap, t]);

  const { id, name, username, avatarUrl, accent } = user;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const renderedAvatar = loadedAvatar && loadedAvatar.original === avatarUrl ? loadedAvatar.url : null;
  const exportKey = JSON.stringify([name, username, renderedAvatar, content, recap]);
  const shareFile = exported?.key === exportKey ? exported.file : null;
  const rememberAvatar = () => {
    const image = avatar.current?.querySelector("img");
    if (image?.complete && image.naturalWidth > 0) {
      setLoadedAvatar({ original: avatarUrl, url: image.currentSrc || image.src });
    }
  };

  useEffect(() => {
    if (!recap || !content) return;
    let live = true;
    void createRewindImage(recap, content, { name, username, initials, avatarUrl: renderedAvatar }).then((file) => {
      if (live) {
        setExported({ key: exportKey, file });
        setShareError(false);
      }
    }).catch(() => {
      if (live) setShareError(true);
    });
    return () => { live = false; };
  }, [content, exportKey, initials, name, recap, renderedAvatar, username]);

  async function share() {
    if (!shareFile || sharing) return;
    setSharing(true);
    setShareError(false);
    try {
      if (navigator.canShare?.({ files: [shareFile] })) {
        await navigator.share({ files: [shareFile], title: content?.title });
        return;
      }
      downloadRewind();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) downloadRewind();
    } finally {
      setSharing(false);
    }
  }

  function downloadRewind() {
    if (!shareFile) return;
    const url = URL.createObjectURL(shareFile);
    const link = document.createElement("a");
    link.href = url;
    link.download = shareFile.name;
    dialog.current?.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5_000);
  }

  const canShare = Boolean(shareFile && navigator.canShare?.({ files: [shareFile] }));
  const ShareIcon = canShare ? Share2 : Download;

  return (
    <dialog
      aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-max(16px,var(--gc-safe-top))-max(16px,var(--gc-safe-bottom)))] w-[calc(100%-24px)] max-w-[400px] overflow-y-auto overscroll-contain rounded-lg border border-white/15 bg-[#101619] p-0 text-[#f4f5ef] backdrop:bg-black/80 backdrop:backdrop-blur-sm"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      ref={dialog}
    >
      <header className="flex items-center justify-between gap-2 border-b border-white/12 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <BrandMark size={26} />
          <span className="text-xs font-bold uppercase">Gym Circle</span>
        </div>
        <button aria-label={t("common.close")} className="gc-pressable grid size-11 shrink-0 place-items-center rounded-lg bg-white/8" onClick={onClose} type="button" autoFocus>
          <X aria-hidden="true" size={20} />
        </button>
      </header>

      <div className="px-4 pt-4 text-center sm:px-6">
        <h2 className="text-[29px] font-black leading-tight text-[#f4f5ef]" id={titleId}>
          {t("rewind.title", { year: REWIND_YEAR })}
        </h2>
        {recap && content ? (
          <>
            <div className="mt-4 flex flex-col items-center gap-2">
              <div onLoadCapture={rememberAvatar} ref={avatar}>
                <AvatarConsistencyRings
                  asOf={recap.asOf}
                  size={136}
                  user={{ id, name, avatarUrl, accent, workoutsThisWeek: recap.workoutsThisWeek,
                    workoutsThisMonth: recap.workoutsThisMonth, activeDaysCount: recap.workoutsThisYear }}
                />
              </div>
              <p className="max-w-full break-words text-lg font-bold">{name}</p>
              <p className="-mt-1 max-w-full break-words text-xs text-white/55">@{username}</p>
            </div>
            <div className="mt-4 border-y border-[#8cfbff]/30 py-3">
              <p className="text-[60px] font-black leading-none tabular-nums text-[#8cfbff]">{recap.trainedDays}</p>
              <p className="mt-1 text-sm font-bold">{content.days}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3 py-3 text-left">
              <div className="min-w-0 border-r border-white/12 pr-2">
                <dt className="text-xs leading-snug text-white/60">{content.streak}</dt>
                <dd className="mt-1 text-base font-bold">{content.streakDays}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs leading-snug text-white/60">{content.sport}</dt>
                <dd className="mt-1 break-words text-base font-bold">{content.favorite}</dd>
              </div>
            </dl>
            <p className="text-xs text-white/55">{content.through}</p>
            <p className="mt-2 text-sm font-bold">{content.next}</p>
          </>
        ) : result && "error" in result ? (
          <div className="py-8">
            <p role="alert" className="text-sm text-white/65">{t("rewind.loadError")}</p>
            <button className="gc-pressable mt-2 min-h-11 px-3 text-sm font-bold text-[#8cfbff]" onClick={() => { setResult(undefined); setAttempt((value) => value + 1); }} type="button">
              {t("common.retry")}
            </button>
          </div>
        ) : (
          <div className="py-12 text-sm text-white/65" role="status">{t("rewind.loading")}</div>
        )}
      </div>

      <footer className="px-4 pb-3 pt-3 sm:px-6">
        {shareError && <p className="mb-2 text-center text-xs text-red-300" role="alert">{t("rewind.shareError")}</p>}
        {recap && <button
          className="gc-pressable flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#8cfbff] px-3 py-2 text-sm font-black text-[#101619] disabled:opacity-45"
          disabled={!shareFile || sharing}
          onClick={() => void share()}
          type="button"
        >
          <ShareIcon aria-hidden="true" size={17} />
          {t(canShare ? "rewind.share" : "rewind.download")}
        </button>}
        <a className="gc-pressable flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-[#f4f5ef]"
          href={GYM_CIRCLE_INSTAGRAM_URL} rel="noopener noreferrer" target="_blank">
          @{GYM_CIRCLE_INSTAGRAM}<ArrowUpRight aria-hidden="true" size={16} />
        </a>
      </footer>
    </dialog>
  );
}

function loadRewindAvatar(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 2500);
    image.onload = () => { window.clearTimeout(timer); resolve(image); };
    image.onerror = () => { window.clearTimeout(timer); resolve(null); };
    image.src = url;
  });
}

async function createRewindImage(
  recap: Rewind,
  content: Content,
  user: { name: string; username: string; initials: string; avatarUrl: string | null },
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#101619";
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.textAlign = "center";

  function label(value: string, y: number, size: number, color = "#f4f5ef", maxWidth = 890, x = 540) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    const fit = Math.min(size, Math.floor(size * maxWidth / Math.max(1, ctx.measureText(value).width)));
    ctx.font = `800 ${fit}px system-ui, sans-serif`;
    ctx.fillText(value, x, y, maxWidth);
  }

  label("GYM CIRCLE", 170, 40, "#8cfbff");
  label(content.title, 284, 108);

  const image = await loadRewindAvatar(user.avatarUrl);
  const centerY = 601;
  const rings = buildConsistencyRings(recap, recap.asOf);
  rings.forEach((ring, index) => {
    const radius = 218 - index * 31;
    ctx.lineWidth = 17;
    ctx.strokeStyle = "#26373d";
    ctx.beginPath();
    ctx.arc(540, centerY, radius, 0, 2 * Math.PI);
    ctx.stroke();
    if (ring.value <= 0) return;
    ctx.strokeStyle = ["#0066ff", "#30d5ff", "#8cfbff"][index];
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(540, centerY, radius, -Math.PI / 2, -Math.PI / 2 + (ring.value / 100) * Math.PI * 2);
    ctx.stroke();
  });
  ctx.save();
  ctx.beginPath();
  ctx.arc(540, centerY, 133, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = "#24414a";
  ctx.fillRect(407, centerY - 133, 266, 266);
  if (image) {
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 407, centerY - 133, 266, 266);
  } else {
    label(user.initials, centerY + 30, 88, "#8cfbff", 200);
  }
  ctx.restore();

  label(user.name, 935, 64);
  label(`@${user.username}`, 993, 36, "#aabac0");
  ctx.fillStyle = "#34535c";
  ctx.fillRect(94, 1056, 892, 2);
  label(String(recap.trainedDays), 1308, 236, "#8cfbff");
  label(content.days, 1387, 46);
  ctx.fillStyle = "#34535c";
  ctx.fillRect(94, 1448, 892, 2);
  ctx.fillRect(539, 1484, 2, 104);
  label(content.streak, 1526, 31, "#aabac0", 406, 314);
  label(content.streakDays, 1599, 60, "#f4f5ef", 406, 314);
  label(content.sport, 1526, 31, "#aabac0", 406, 766);
  label(content.favorite, 1599, 60, "#f4f5ef", 406, 766);
  label(content.through, 1680, 29, "#aabac0");
  label(content.next, 1743, 45);
  label(`@${GYM_CIRCLE_INSTAGRAM}`, 1817, 38, "#8cfbff");
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Image unavailable")), "image/png"),
  );
  return new File([blob], `gym-circle-rewind-${REWIND_YEAR}.png`, { type: "image/png" });
}
