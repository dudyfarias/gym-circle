"use client";

import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import {
  getSportLocalizedName,
  normalizeSportSearchText,
  type SportDefinition,
} from "@gym-circle/core/domain";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SportCatalogBrowser, SportIcon } from "./SportCatalogBrowser";
import { useSportCatalogPersonalization } from "./useSportCatalogPersonalization";

export function SportCatalogSection({
  activeSportId,
  children,
  enabled,
  onStart,
  userId,
}: {
  activeSportId?: string | null;
  children?: ReactNode;
  enabled: boolean;
  onStart: (sport: SportDefinition) => void;
  userId: string;
}) {
  const { i18n, t } = useTranslation();
  const openedAtRef = useRef(0);
  const searchTimerRef = useRef<number | undefined>(undefined);
  const trackedQueryRef = useRef("");
  const {
    favoriteIds,
    rankedSports,
    toggleFavorite: persistFavorite,
    track,
    usageCountBySport,
  } = useSportCatalogPersonalization({ activeSportId, enabled, userId });
  const personalized = rankedSports.filter(
    (sport) => favoriteIds.has(sport.id) || (usageCountBySport.get(sport.id) ?? 0) > 0,
  );
  const quickAccess = (personalized.length ? personalized : rankedSports).slice(0, 6);

  useEffect(() => {
    if (!enabled) return;
    openedAtRef.current = window.performance.now();
    void track("sport_catalog_opened", { catalog_size: rankedSports.length });
    return () => window.clearTimeout(searchTimerRef.current);
  }, [enabled, rankedSports.length, track]);

  function trackSearch(query: string, count: number) {
    window.clearTimeout(searchTimerRef.current);
    const normalized = normalizeSportSearchText(query);
    if (!enabled || normalized.length < 2) return;
    searchTimerRef.current = window.setTimeout(() => {
      if (trackedQueryRef.current === normalized) return;
      trackedQueryRef.current = normalized;
      void track("sport_searched", { query_length: normalized.length, results_count: count });
    }, 500);
  }

  function startSport(sport: SportDefinition, eventTimeStamp: number) {
    if (Capacitor.isNativePlatform()) {
      void Keyboard.hide().catch(() => {});
    }
    void track("sport_started", {
      sport_id: sport.id,
      time_to_start_ms: Math.max(0, eventTimeStamp - openedAtRef.current),
    });
    onStart(sport);
  }

  return (
    <section className="mt-7">
      <h3 className="mb-3 text-base font-black text-white">{t("workout.sports.all")}</h3>
      <SportCatalogBrowser
        browseIntro={(
          <>
            <div className="mt-4">
              <h4 className="text-sm font-bold text-white">{t("workout.sports.quickAccess")}</h4>
              <div className="gc-scrollbar -mx-5 mt-2 flex snap-x gap-2 overflow-x-auto px-5 pb-1">
                {quickAccess.map((sport) => (
                  <button
                    className="gc-pressable flex min-h-12 min-w-[116px] max-w-[152px] shrink-0 snap-start items-center gap-2 rounded-lg border border-[var(--gc-brand)]/15 bg-[var(--gc-brand)]/[0.06] px-3 py-2 text-left text-xs font-bold text-white"
                    key={sport.id}
                    onClick={(event) => startSport(sport, event.timeStamp)}
                    type="button"
                  >
                    <span className="shrink-0 text-[var(--gc-brand)]"><SportIcon icon={sport.icon} /></span>
                    <span className="min-w-0 break-words">{getSportLocalizedName(sport, i18n.language)}</span>
                  </button>
                ))}
              </div>
            </div>
            {children}
          </>
        )}
        favoriteIds={favoriteIds}
        onFavorite={(sport) => void persistFavorite(sport).catch(() => {})}
        onSearchChange={trackSearch}
        onSelect={startSport}
        sports={rankedSports}
      />
    </section>
  );
}
