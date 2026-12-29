'use client';

import React, { useEffect, useRef } from 'react';
import { Calendar } from 'lucide-react';
import {
  getTodayJalali,
  jalaliStringToIsoDate,
  toEnglishDigitsStr,
  toPersianDigitsStr,
} from '@/lib/jalali';

declare global {
  interface Window {
    jalaliDatepicker?: {
      startWatch: (options?: Record<string, unknown>) => void;
      updateOptions: (options?: Record<string, unknown>) => void;
      show: (input: HTMLInputElement) => void;
      hide: () => void;
    };
  }
}

let jdpInitialized = false;

async function ensureJalaliDatePickerLoaded(timeZone: string) {
  if (typeof window === 'undefined') return;
  if (!window.jalaliDatepicker) {
    await import('@majidh1/jalalidatepicker');
  }
  const today = getTodayJalali(timeZone);
  if (window.jalaliDatepicker) {
    const opts = {
      persianDigits: true,
      showTodayBtn: true,
      showEmptyBtn: true,
      useDropdownYears: true,
      autoShow: true,
      autoHide: true,
      hideAfterChange: true,
      zIndex: 10050,
      today,
      days: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'],
      months: [
        'فروردین',
        'اردیبهشت',
        'خرداد',
        'تیر',
        'مرداد',
        'شهریور',
        'مهر',
        'آبان',
        'آذر',
        'دی',
        'بهمن',
        'اسفند',
      ],
    };
    if (!jdpInitialized) {
      window.jalaliDatepicker.startWatch(opts);
      jdpInitialized = true;
    } else {
      window.jalaliDatepicker.updateOptions({ today, zIndex: 10050, persianDigits: true });
    }
  }
}

export interface JalaliDateInputProps {
  value: string; // Jalali string e.g. ۱۴۰۵/۱۰/۰۸ or 1405/10/08
  onChange: (jalaliDisplay: string, gregorianIso: string | null) => void;
  placeholder?: string;
  timeZone?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
}

export default function JalaliDateInput({
  value,
  onChange,
  placeholder = 'انتخاب تاریخ شمسی...',
  timeZone = 'Asia/Tehran',
  className = '',
  id,
  disabled = false,
}: JalaliDateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void ensureJalaliDatePickerLoaded(timeZone);
  }, [timeZone]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;

    const handleJdpChange = () => {
      const rawVal = el.value;
      const persianDisplay = rawVal ? toPersianDigitsStr(toEnglishDigitsStr(rawVal)) : '';
      const iso = rawVal ? jalaliStringToIsoDate(rawVal) : null;
      onChange(persianDisplay, iso);
    };

    el.addEventListener('jdp:change', handleJdpChange);
    el.addEventListener('change', handleJdpChange);
    return () => {
      el.removeEventListener('jdp:change', handleJdpChange);
      el.removeEventListener('change', handleJdpChange);
    };
  }, [onChange]);

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        data-jdp=""
        disabled={disabled}
        value={value ? toPersianDigitsStr(value) : ''}
        onChange={(e) => {
          const val = e.target.value;
          onChange(val, jalaliStringToIsoDate(val));
        }}
        onFocus={() => {
          void ensureJalaliDatePickerLoaded(timeZone).then(() => {
            if (inputRef.current && window.jalaliDatepicker) {
              window.jalaliDatepicker.show(inputRef.current);
            }
          });
        }}
        placeholder={placeholder}
        dir="ltr"
        className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 pl-8 text-sm text-right text-slate-900 dark:text-slate-100 focus:border-[#2B579A] focus:outline-none focus:ring-1 focus:ring-[#2B579A]"
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={() => {
          if (inputRef.current) {
            inputRef.current.focus();
            window.jalaliDatepicker?.show(inputRef.current);
          }
        }}
        className="absolute left-2 text-slate-500 hover:text-[#2B579A] dark:text-slate-400"
        title="باز کردن تقویم شمسی"
      >
        <Calendar className="h-4 w-4" />
      </button>
    </div>
  );
}
