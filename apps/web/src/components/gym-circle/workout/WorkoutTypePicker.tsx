"use client";

import { findSportByName, getSportLocalizedName, normalizeSportSearchText, SPORT_CATALOG } from "@gym-circle/core/domain";
import { ChevronDown, Dumbbell, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SportCatalogBrowser } from "./SportCatalogBrowser";

export const MAX_WORKOUT_TYPES = 5;

export function WorkoutTypePicker({
  title,
  emptyLabel,
  values,
  onChange,
}: {
  title: string;
  emptyLabel: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const { i18n } = useTranslation();
  const summary = values.map((value) => {
    const sport = findSportByName(value);
    return sport ? getSportLocalizedName(sport, i18n.language) : value;
  }).join(", ");

  return (
    <div className="border-b border-white/10">
      <button
        aria-expanded={open}
        className="gc-pressable flex min-h-14 w-full items-center gap-3 text-left"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <Dumbbell aria-hidden="true" className="shrink-0" size={22} />
        <span className="min-w-0 flex-1 text-base font-medium">{title}</span>
        <span className="max-w-32 truncate text-sm text-white/55">{summary || emptyLabel}</span>
        <ChevronDown aria-hidden="true" className={open ? "shrink-0 rotate-180 text-white/55" : "shrink-0 text-white/55"} size={20} />
      </button>
      {open && <WorkoutTypeOptions values={values} onChange={onChange} />}
    </div>
  );
}

function WorkoutTypeOptions({
  values,
  onChange,
}: {
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const { i18n, t } = useTranslation();
  const selections = values.map((value) => ({ value, sport: findSportByName(value) }));
  const selectedIds = new Set(selections.flatMap(({ sport }) => sport ? [sport.id] : []));
  const selectionFull = values.length >= MAX_WORKOUT_TYPES;

  return (
    <div className="pb-3 pt-2">
      {selections.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {selections.map(({ value, sport }, index) => {
            const name = sport ? getSportLocalizedName(sport, i18n.language) : value;
            return (
              <li className="max-w-full" key={index}>
                <button
                  aria-label={t("workout.sports.removeSelection", { name })}
                  className="gc-pressable flex min-h-11 max-w-full items-center gap-2 rounded-full bg-[var(--gc-brand)]/12 px-3 py-1 text-left text-sm font-semibold text-[var(--gc-brand)]"
                  onClick={() => onChange(values.filter((_, current) => current !== index))}
                  type="button"
                >
                  <span className="min-w-0 break-words">{name}</span>
                  <X aria-hidden="true" className="shrink-0" size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {selectionFull && <p className="mb-2 text-xs text-white/65">{t("workout.sports.selectionLimit", { count: MAX_WORKOUT_TYPES })}</p>}
      <SportCatalogBrowser
        onAddCustom={(name) => {
          if (!selectionFull && !values.some((value) => normalizeSportSearchText(value) === normalizeSportSearchText(name))) {
            onChange([...values, name]);
          }
        }}
        onSelect={(sport) => {
          if (selectedIds.has(sport.id)) {
            onChange(selections.filter((item) => item.sport?.id !== sport.id).map((item) => item.value));
          } else if (!selectionFull) {
            onChange([...values, sport.localizedName.ptBR]);
          }
        }}
        selectedIds={selectedIds}
        selectionFull={selectionFull}
        sports={SPORT_CATALOG}
      />
    </div>
  );
}
