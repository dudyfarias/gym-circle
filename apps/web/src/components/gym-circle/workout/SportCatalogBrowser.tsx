"use client";

import {
  SPORT_CATEGORY_IDS,
  findSportByName,
  getSportLocalizedName,
  normalizeSportSearchText,
  searchSports,
  type SportCategoryId,
  type SportDefinition,
  type SportIconKey,
} from "@gym-circle/core/domain";
import {
  Activity, Bike, Check, ChevronDown, CircleDot, Dumbbell, Flame, Footprints,
  HeartPulse, Mountain, MoveRight, PersonStanding, Plus, Search, ShipWheel,
  Sparkles, Star, Timer, Trophy, Waves, X, type LucideIcon,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

const ICONS: Record<SportIconKey, LucideIcon> = {
  activity: Activity,
  bike: Bike,
  "boxing-glove": Trophy,
  "circle-dot": CircleDot,
  dumbbell: Dumbbell,
  flame: Flame,
  footprints: Footprints,
  "heart-pulse": HeartPulse,
  mountain: Mountain,
  "move-right": MoveRight,
  "person-standing": PersonStanding,
  racket: CircleDot,
  "ship-wheel": ShipWheel,
  sparkles: Sparkles,
  timer: Timer,
  trophy: Trophy,
  waves: Waves,
};

export function SportIcon({ icon }: { icon: SportIconKey }) {
  const Icon = ICONS[icon];
  return <Icon aria-hidden="true" size={18} strokeWidth={2.2} />;
}

type SportCatalogBrowserProps = {
  sports: readonly SportDefinition[];
  onSelect: (sport: SportDefinition, eventTimeStamp: number) => void;
  onSearchChange?: (query: string, count: number) => void;
  onFavorite?: (sport: SportDefinition) => void;
  favoriteIds?: ReadonlySet<string>;
  selectedIds?: ReadonlySet<string>;
  selectionFull?: boolean;
  onAddCustom?: (name: string) => void;
  browseIntro?: ReactNode;
};

export function SportCatalogBrowser({
  sports,
  onSelect,
  onSearchChange,
  onFavorite,
  favoriteIds,
  selectedIds,
  selectionFull,
  onAddCustom,
  browseIntro,
}: SportCatalogBrowserProps) {
  const { i18n, t } = useTranslation();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SportCategoryId | "all">("all");
  const inputRef = useRef<HTMLInputElement>(null);
  const hasQuery = Boolean(normalizeSportSearchText(query));
  const customName = hasQuery && !findSportByName(query) ? query.trim() : null;
  const results = searchSports(query, sports);
  // Search spans the whole catalog, while clearing it restores the chosen group.
  const filtered = hasQuery || category === "all"
    ? results
    : results.filter((sport) => sport.category === category);
  const groups = !hasQuery && category === "all"
    ? SPORT_CATEGORY_IDS.map((id) => ({
        id,
        sports: filtered.filter((sport) => sport.category === id),
      })).filter((group) => group.sports.length > 0)
    : [{ id: null, sports: filtered }];

  function changeQuery(value: string) {
    setQuery(value);
    onSearchChange?.(value, searchSports(value, sports).length);
  }

  function renderSport(sport: SportDefinition) {
    const name = getSportLocalizedName(sport, i18n.language);
    const selected = selectedIds?.has(sport.id);
    const favorite = favoriteIds?.has(sport.id) ?? false;
    return (
      <li className="flex min-w-0 items-center gap-1 border-b border-white/[0.08]" key={sport.id}>
        <button
          aria-pressed={selectedIds ? Boolean(selected) : undefined}
          className="gc-pressable flex min-h-12 min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left text-sm font-semibold text-white disabled:opacity-40"
          disabled={!selected && selectionFull}
          onClick={(event) => {
            inputRef.current?.blur();
            onSelect(sport, event.timeStamp);
          }}
          type="button"
        >
          <span className="shrink-0 text-[var(--gc-brand)]"><SportIcon icon={sport.icon} /></span>
          <span className="min-w-0 flex-1 break-words">{name}</span>
          {selectedIds && (selected ? <Check aria-hidden="true" size={17} /> : <Plus aria-hidden="true" size={17} />)}
        </button>
        {onFavorite && (
          <button
            aria-label={t(favorite ? "workout.sports.removeFavoriteNamed" : "workout.sports.addFavoriteNamed", { name })}
            aria-pressed={favorite}
            className="gc-pressable grid size-11 shrink-0 place-items-center rounded-lg text-white/55 aria-pressed:text-[#ffd60a]"
            onClick={() => onFavorite(sport)}
            type="button"
          >
            <Star aria-hidden="true" fill={favorite ? "currentColor" : "none"} size={16} />
          </button>
        )}
      </li>
    );
  }

  return (
    <>
      <div className="flex min-h-12 items-center gap-3 rounded-lg border border-white/10 bg-white/5 pl-3 pr-1 focus-within:border-[var(--gc-brand)]">
        <Search aria-hidden="true" className="shrink-0 text-white/55" size={18} />
        <input
          aria-label={t("workout.sports.searchPlaceholder")}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-white outline-none placeholder:text-white/45 [&::-webkit-search-cancel-button]:hidden"
          enterKeyHint="search"
          maxLength={64}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            event.currentTarget.blur();
          }}
          placeholder={t("workout.sports.searchPlaceholder")}
          ref={inputRef}
          type="search"
          value={query}
        />
        {query && (
          <button
            aria-label={t("workout.sports.clearSearch")}
            className="gc-pressable grid size-11 shrink-0 place-items-center text-white/65"
            onClick={() => changeQuery("")}
            type="button"
          >
            <X aria-hidden="true" size={18} />
          </button>
        )}
      </div>

      {!query.trim() && category === "all" && browseIntro}

      <div className="mb-1 mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {!hasQuery && (
          <label className="relative min-w-0 max-w-full">
            <select
              aria-label={t("workout.sports.categoryFilter")}
              className="min-h-11 max-w-full appearance-none rounded-lg bg-white/10 py-2 pl-3 pr-8 text-sm font-semibold text-white"
              onChange={(event) => setCategory(event.target.value as typeof category)}
              value={category}
            >
              {(["all", ...SPORT_CATEGORY_IDS] as const).map((id) => (
                <option className="bg-[#111214]" key={id} value={id}>
                  {t(`workout.sports.categories.${id}`)}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-white/65" size={16} />
          </label>
        )}
        <p aria-live="polite" className="text-xs font-semibold text-white/55">
          {t("workout.sports.resultCount", { count: filtered.length })}
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className={onAddCustom ? "max-h-[min(36dvh,18rem)] overflow-y-auto overscroll-contain" : undefined}>
          {groups.map((group) => (
            <div className="pb-2" key={group.id ?? "results"}>
              {group.id && (
                <h3 className="px-2 pb-1 pt-3 text-xs font-bold text-white/55">
                  {t(`workout.sports.categories.${group.id}`)}
                </h3>
              )}
              <ul>{group.sports.map(renderSport)}</ul>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-3 text-sm text-white/65">{t("workout.sports.empty")}</p>
      )}
      {customName && onAddCustom && (
        <button
          className="gc-pressable mt-1 flex min-h-11 max-w-full items-center gap-2 text-left text-sm font-semibold text-[var(--gc-brand)] disabled:opacity-40"
          disabled={selectionFull}
          onClick={() => {
            inputRef.current?.blur();
            onAddCustom(customName);
            changeQuery("");
          }}
          type="button"
        >
          <Plus aria-hidden="true" className="shrink-0" size={17} />
          <span className="min-w-0 break-words">{t("workout.sports.useCustom", { name: customName })}</span>
        </button>
      )}
    </>
  );
}
