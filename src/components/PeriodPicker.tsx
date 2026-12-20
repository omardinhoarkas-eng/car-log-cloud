"use client";

import { useState } from "react";
import clsx from "clsx";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../context/i18n";
import { usePeriod, PERIOD_PRESETS, PeriodPreset } from "../lib/period";
import { addDaysISO, addMonthsISO, formatDate, todayISO } from "../lib/format";
import { Modal, Button, Select, FIELD_BASE } from "../components/ui";

/* eslint-disable ts-patterns/no-magic-numbers */
const MONTH_LEN = 7; // "yyyy-mm"
const DAY_POS = 8; // day component position in "yyyy-mm-dd"
/* eslint-enable ts-patterns/no-magic-numbers */

const WEEKDAYS: Record<string, string[]> = {
  en: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
  ar: ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"],
};

type DayState = "sel" | "inRange" | "today" | "normal";
const STATE_CLASSES: Record<DayState, string> = {
  sel: "bg-accent text-white font-semibold",
  inRange: "bg-accentSoft",
  today: "text-accent font-semibold",
  normal: "text-ink hover:bg-accent-soft",
};
const BASE_CELL = "mx-auto grid h-8 w-8 cursor-pointer place-items-center rounded-md text-xs transition";

function MonthPanel({
  monthISO,
  fromISO,
  toISO,
  onDayClick,
}: {
  monthISO: string;
  fromISO: string;
  toISO: string;
  onDayClick: (iso: string) => void;
}) {
  const { t, lang } = useI18n();
  const monthStartISO = `${monthISO}-01`;
  const nextMonthISO = addMonthsISO(monthStartISO, 1);
  const lastDayISO = addDaysISO(`${nextMonthISO}-01`, -1);
  const lastDayNum = Number(lastDayISO.slice(DAY_POS));
  const leadDays = new Date(`${monthStartISO}T00:00:00`).getDay();
  const dayISOs = Array.from({ length: lastDayNum }, (_, i) => addDaysISO(monthStartISO, i));
  const stateOf = (iso: string): DayState => {
    if (iso === fromISO || iso === toISO) return "sel";
    if (fromISO !== "" && toISO !== "" && iso > fromISO && iso < toISO) return "inRange";
    if (iso === todayISO()) return "today";
    return "normal";
  };

  return (
    <div className="flex-1">
      <div className="grid grid-cols-7 text-center text-[10px] font-medium text-faint">
        {(WEEKDAYS[lang] ?? WEEKDAYS.en).map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {Array.from({ length: leadDays }, (_, i) => (
          <span key={`blank-${i}`} className="h-8" />
        ))}
        {dayISOs.map((iso) => (
          <button
            key={iso}
            type="button"
            onClick={() => onDayClick(iso)}
            aria-label={t("Date") + " " + iso}
            className={clsx(BASE_CELL, STATE_CLASSES[stateOf(iso)])}
          >
            {iso.slice(DAY_POS)}
          </button>
        ))}
      </div>
    </div>
  );
}

function RangePickerModal({
  open,
  onClose,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (fromISO: string, toISO: string) => void;
}) {
  const { t } = useI18n();
  const [fromISO, setFromISO] = useState("");
  const [toISO, setToISO] = useState("");
  const [viewStart, setViewStart] = useState(() => todayISO().slice(0, MONTH_LEN) + "-01");
  const viewEnd = addMonthsISO(viewStart, 1);

  const clickDay = (iso: string) => {
    if (fromISO === "" || toISO !== "") {
      setFromISO(iso);
      setToISO("");
      return;
    }
    if (iso < fromISO) {
      setFromISO(iso);
      return;
    }
    setToISO(iso);
  };

  const monthLabel = (mISO: string) =>
    new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
      new Date(`${mISO}T00:00:00`)
    );

  const commit = () => {
    if (!fromISO || !toISO) return;
    onApply(fromISO < toISO ? fromISO : toISO, fromISO < toISO ? toISO : fromISO);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={t("Custom range")} wide>
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setViewStart(addMonthsISO(viewStart, -1))} aria-label={t("Previous month")}>
          <ChevronLeft className="size-4" />
        </Button>
        <div className="flex gap-3 text-sm font-medium text-ink">
          <span>{monthLabel(viewStart)}</span>
          <span className="text-faint">/</span>
          <span>{monthLabel(viewEnd)}</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setViewStart(viewEnd)} aria-label={t("Next month")}>
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        <MonthPanel monthISO={viewStart} fromISO={fromISO} toISO={toISO} onDayClick={clickDay} />
        <MonthPanel monthISO={viewEnd} fromISO={fromISO} toISO={toISO} onDayClick={clickDay} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-hair pt-3">
        <div className="flex items-center gap-3 text-xs text-muted">
          <span>
            {t("From")}: <span className="text-ink">{fromISO ? formatDate(fromISO) : "—"}</span>
          </span>
          <span>
            {t("To")}: <span className="text-ink">{toISO ? formatDate(toISO) : "—"}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button size="sm" disabled={!fromISO || !toISO} onClick={commit}>
            {t("Apply")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function PeriodPicker({ className }: { className?: string } = {}) {
  const { t } = useI18n();
  const [range, setPeriod] = usePeriod();
  const [pickerOpen, setPickerOpen] = useState(false);

  const choose = (value: string) => {
    const preset = value as PeriodPreset;
    if (preset === "custom") {
      setPickerOpen(true);
      return;
    }
    setPeriod(preset, range.from, range.to);
  };

  return (
    <div className={className}>
      <div className="relative">
        <CalendarDays className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <Select
          value={range.preset}
          onChange={(e) => choose(e.target.value)}
          aria-label={t("Period")}
          className={clsx(FIELD_BASE, "appearance-none ps-9")}
        >
          {PERIOD_PRESETS.map((p) => (
            <option key={p.key} value={p.key}>
              {t(p.label)}
            </option>
          ))}
        </Select>
        <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      </div>
      <RangePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onApply={(from, to) => setPeriod("custom", from, to)}
      />
    </div>
  );
}
