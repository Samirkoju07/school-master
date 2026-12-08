'use client';

import { forwardRef, useEffect, useRef, useState, type CSSProperties } from 'react';
import NepaliDate, { dateConfigMap } from 'nepali-date-converter';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { createPortal } from 'react-dom';
import {
  convertAdDateToNepali,
  convertNepaliDateToAd,
  type DateSystem,
} from '@/lib/nepaliDate';

const adMonths = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const bsMonths = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Aswin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const supportedBsYears = Object.keys(dateConfigMap).map(Number).sort((a, b) => a - b);

interface CalendarDateInputProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  dateTime?: boolean;
  minDate?: string;
  className?: string;
  disabled?: boolean;
  'aria-invalid'?: boolean;
}

interface CalendarDateParts {
  year: number;
  month: number;
  day: number;
}

function parseDate(value: string): CalendarDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) };
}

function formatDate({ year, month, day }: CalendarDateParts) {
  return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getTodayAdDate() {
  const today = new Date();
  return { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() };
}

function getCalendarDate(value: string, system: DateSystem): CalendarDateParts | null {
  const dateValue = value.split('T')[0];
  if (!dateValue) return null;
  if (system === 'AD') return parseDate(dateValue);

  const bsDate = convertAdDateToNepali(dateValue);
  return bsDate ? parseDate(bsDate) : null;
}

function getInitialCalendarDate(
  value: string,
  system: DateSystem,
  minDate?: string,
): CalendarDateParts {
  const selectedDate = getCalendarDate(value, system);
  const selectedAdDate = value.split('T')[0];
  if (selectedDate && (!minDate || !selectedAdDate || selectedAdDate >= minDate)) {
    return selectedDate;
  }

  if (minDate) {
    const minimumCalendarDate = getCalendarDate(minDate, system);
    if (minimumCalendarDate) return minimumCalendarDate;
  }

  const today = getTodayAdDate();
  if (system === 'AD') return today;

  const todayBsDate = convertAdDateToNepali(formatDate(today));
  return todayBsDate ? parseDate(todayBsDate)! : { year: supportedBsYears[0], month: 0, day: 1 };
}

function getDaysInMonth(system: DateSystem, year: number, month: number) {
  if (system === 'BS') {
    const monthName = bsMonths[month];
    return dateConfigMap[String(year)]?.[monthName as keyof (typeof dateConfigMap)[string]] ?? 0;
  }

  const date = new Date(0);
  date.setFullYear(year, month + 1, 0);
  date.setHours(0, 0, 0, 0);
  return date.getDate();
}

function getFirstWeekday(system: DateSystem, year: number, month: number) {
  if (system === 'BS') return new NepaliDate(year, month, 1).getDay();

  const date = new Date(0);
  date.setFullYear(year, month, 1);
  date.setHours(0, 0, 0, 0);
  return date.getDay();
}

const DateCalendarInput = forwardRef<HTMLButtonElement, CalendarDateInputProps>(
  function DateCalendarInput(
    {
      value,
      onChange,
      onBlur,
      name,
      dateTime = false,
      minDate,
      className = '',
      disabled = false,
      ...ariaProps
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [dateSystem, setDateSystem] = useState<DateSystem>('AD');
    const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
    const [popoverPosition, setPopoverPosition] = useState<CSSProperties>({});
    const initialDate = getInitialCalendarDate(value, dateSystem, minDate);
    const [viewYear, setViewYear] = useState(initialDate.year);
    const [viewMonth, setViewMonth] = useState(initialDate.month);
    const [timeValue, setTimeValue] = useState(value.split('T')[1] || '');

    useEffect(() => {
      setTimeValue(value.split('T')[1] || '');
    }, [value]);

    useEffect(() => {
      if (!isOpen) return;

      const updatePopoverPosition = () => {
        const trigger = triggerRef.current;
        if (!trigger) return;

        const rect = trigger.getBoundingClientRect();
        const dialogContent = trigger.closest<HTMLElement>('[role="dialog"]');
        const popupHeight = 460;
        const popupWidth = Math.min(320, window.innerWidth - 16);
        const placeAbove = window.innerHeight - rect.bottom < popupHeight && rect.top > popupHeight;

        if (dialogContent) {
          const dialogRect = dialogContent.getBoundingClientRect();
          setPortalContainer(dialogContent);
          setPopoverPosition({
            position: 'absolute',
            left: Math.max(8, Math.min(rect.left - dialogRect.left, dialogRect.width - popupWidth - 8)),
            top: placeAbove
              ? rect.top - dialogRect.top - popupHeight - 8
              : rect.bottom - dialogRect.top + 8,
          });
        } else {
          setPortalContainer(document.body);
          setPopoverPosition({
            position: 'fixed',
            left: Math.max(8, Math.min(rect.left, window.innerWidth - popupWidth - 8)),
            top: placeAbove ? rect.top - popupHeight - 8 : rect.bottom + 8,
          });
        }
      };

      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target as Node;
        if (
          !containerRef.current?.contains(target) &&
          !popoverRef.current?.contains(target)
        ) {
          setIsOpen(false);
        }
      };
      updatePopoverPosition();
      document.addEventListener('pointerdown', handlePointerDown);
      window.addEventListener('resize', updatePopoverPosition);
      window.addEventListener('scroll', updatePopoverPosition, true);
      return () => {
        document.removeEventListener('pointerdown', handlePointerDown);
        window.removeEventListener('resize', updatePopoverPosition);
        window.removeEventListener('scroll', updatePopoverPosition, true);
      };
    }, [isOpen]);

    const openCalendar = () => {
      if (isOpen) {
        setIsOpen(false);
        return;
      }

      const selectedDate = getInitialCalendarDate(value, dateSystem, minDate);
      setViewYear(selectedDate.year);
      setViewMonth(selectedDate.month);
      setIsOpen(true);
    };

    const changeDateSystem = (system: DateSystem) => {
      if (system === dateSystem) return;
      const selectedDate = getInitialCalendarDate(value, system, minDate);
      setDateSystem(system);
      setViewYear(selectedDate.year);
      setViewMonth(selectedDate.month);
    };

    const changeMonth = (amount: number) => {
      let nextYear = viewYear;
      let nextMonth = viewMonth + amount;
      if (nextMonth < 0) {
        nextMonth = 11;
        nextYear -= 1;
      } else if (nextMonth > 11) {
        nextMonth = 0;
        nextYear += 1;
      }

      if (dateSystem === 'BS' && !dateConfigMap[String(nextYear)]) return;
      if (dateSystem === 'AD' && (nextYear < 1 || nextYear > 9999)) return;
      setViewYear(nextYear);
      setViewMonth(nextMonth);
    };

    const selectDate = (day: number) => {
      const selectedDate = formatDate({ year: viewYear, month: viewMonth, day });
      const adDate = dateSystem === 'BS' ? convertNepaliDateToAd(selectedDate) : selectedDate;
      if (!adDate || (minDate && adDate < minDate)) return;

      if (dateTime) {
        const time = timeValue || '00:00';
        setTimeValue(time);
        onChange(`${adDate}T${time}`);
      } else {
        onChange(adDate);
      }
      setIsOpen(false);
    };

    const datePart = value.split('T')[0];
    const shownDate =
      dateSystem === 'BS'
        ? convertAdDateToNepali(datePart)
        : parseDate(datePart)
          ? datePart
          : '';
    const selectedDate = getCalendarDate(value, dateSystem);
    const daysInMonth = getDaysInMonth(dateSystem, viewYear, viewMonth);
    const firstWeekday = getFirstWeekday(dateSystem, viewYear, viewMonth);
    const days = [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
    const currentYear = new Date().getFullYear();
    const years =
      dateSystem === 'BS'
        ? supportedBsYears
        : Array.from(
            { length: Math.max(currentYear + 20, viewYear) - Math.min(currentYear - 120, viewYear) + 1 },
            (_, index) => Math.min(currentYear - 120, viewYear) + index,
          );
    const months = dateSystem === 'BS' ? bsMonths : adMonths;
    const baseInputClassName = className.replace(/\bw-full\b/g, '').trim();
    const displayValue = shownDate || 'Select date';

    return (
      <div ref={containerRef} className="relative w-full">
        <div className={dateTime ? 'flex w-full gap-2' : 'w-full'}>
          <button
            ref={(element) => {
              triggerRef.current = element;
              if (typeof ref === 'function') ref(element);
              else if (ref) ref.current = element;
            }}
            type="button"
            name={name}
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-label={`Choose date, currently displayed as ${dateSystem === 'AD' ? 'English' : 'Nepali'} calendar`}
            onBlur={onBlur}
            onClick={openCalendar}
            className={`${baseInputClassName} inline-flex items-center justify-between text-left ${
              dateTime ? 'min-w-0 flex-1' : 'w-full'
            }`}
            {...ariaProps}
          >
            <span className={shownDate ? '' : 'text-gray-400'}>{displayValue}</span>
            <CalendarDays className="ml-2 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
          </button>
          {dateTime && (
            <input
              type="time"
              value={timeValue}
              disabled={disabled}
              aria-label="Due time"
              onChange={(event) => {
                setTimeValue(event.target.value);
                if (datePart) onChange(`${datePart}T${event.target.value}`);
              }}
              className={`${baseInputClassName} w-36`}
            />
          )}
        </div>

        {isOpen && portalContainer && createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose a date"
            style={popoverPosition}
            className="z-[100] w-80 max-w-[calc(100vw-1rem)] rounded-xl border border-gray-200 bg-white p-3 shadow-xl dark:border-gray-700 dark:bg-gray-800"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="inline-flex rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
                {(['AD', 'BS'] as const).map((system) => (
                  <button
                    key={system}
                    type="button"
                    aria-pressed={dateSystem === system}
                    onClick={() => changeDateSystem(system)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                      dateSystem === system
                        ? 'bg-white text-indigo-700 shadow dark:bg-gray-700 dark:text-indigo-300'
                        : 'text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    {system === 'AD' ? 'English (AD)' : 'Nepali (BS)'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-md px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                aria-label="Close calendar"
              >
                ×
              </button>
            </div>

            <div className="mb-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                disabled={
                  dateSystem === 'BS' &&
                  viewYear === supportedBsYears[0] &&
                  viewMonth === 0
                }
                aria-label="Previous month"
                className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                aria-label="Month"
                value={viewMonth}
                onChange={(event) => setViewMonth(Number(event.target.value))}
                className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                {months.map((month, index) => (
                  <option key={month} value={index}>{month}</option>
                ))}
              </select>
              <select
                aria-label="Year"
                value={viewYear}
                onChange={(event) => setViewYear(Number(event.target.value))}
                className="w-24 rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                disabled={
                  dateSystem === 'BS' &&
                  viewYear === supportedBsYears[supportedBsYears.length - 1] &&
                  viewMonth === 11
                }
                aria-label="Next month"
                className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-xs font-medium text-gray-500 dark:text-gray-400">
              {weekdays.map((day) => <span key={day} className="py-2">{day}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, index) =>
                day === null ? (
                  <span key={`empty-${index}`} />
                ) : (
                  (() => {
                    const calendarDate = formatDate({ year: viewYear, month: viewMonth, day });
                    const adDate =
                      dateSystem === 'BS'
                        ? convertNepaliDateToAd(calendarDate)
                        : calendarDate;
                    const isBeforeMinimum = Boolean(minDate && (!adDate || adDate < minDate));
                    const isSelected =
                      selectedDate?.year === viewYear &&
                      selectedDate.month === viewMonth &&
                      selectedDate.day === day;

                    return (
                      <button
                        key={day}
                        type="button"
                        disabled={isBeforeMinimum}
                        aria-pressed={isSelected}
                        onClick={() => selectDate(day)}
                        className={`h-9 rounded-lg text-sm hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-inherit dark:hover:bg-indigo-900/40 dark:hover:text-indigo-300 ${
                          isSelected
                            ? 'bg-indigo-600 font-semibold text-white hover:bg-indigo-700 hover:text-white dark:bg-indigo-600'
                            : 'text-gray-800 dark:text-gray-200'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })()
                ),
              )}
            </div>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setTimeValue('');
                  setIsOpen(false);
                }}
                className="mt-3 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/30"
              >
                Clear date
              </button>
            )}
          </div>,
          portalContainer,
        )}
      </div>
    );
  },
);

export default DateCalendarInput;
