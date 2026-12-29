'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface FloatingPopoverProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  align?: 'right' | 'left' | 'center';
  minWidth?: number;
  maxWidth?: number;
  className?: string;
  role?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

/**
 * Renders any dropdown/popover into document.body via React Portal so it can NEVER
 * be clipped by overflow-x:auto Ribbon bars, sticky rulers, or mobile drawers.
 * Automatically clamps within viewport bounds and supports Escape & outside-click dismissal.
 */
export default function FloatingPopover({
  open,
  anchorRef,
  onClose,
  align = 'right',
  minWidth = 160,
  maxWidth = 400,
  className = '',
  role = 'dialog',
  ariaLabel,
  children,
}: FloatingPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  const updatePosition = () => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const popRect = popoverRef.current?.getBoundingClientRect();
    const popWidth = Math.min(
      window.innerWidth - 16,
      Math.max(minWidth, popRect?.width || minWidth)
    );
    const popHeight = popRect?.height || 260;

    let left = rect.left;
    if (align === 'right') {
      // Align right edge of popover with right edge of anchor (natural for RTL)
      left = rect.right - popWidth;
    } else if (align === 'center') {
      left = rect.left + rect.width / 2 - popWidth / 2;
    }

    // Clamp horizontally within viewport
    const margin = 8;
    left = Math.max(margin, Math.min(window.innerWidth - popWidth - margin, left));

    // Place below anchor; flip above only if bottom overflows and above has more space
    let top = rect.bottom + 4;
    if (top + popHeight > window.innerHeight - margin && rect.top > popHeight + margin) {
      top = Math.max(margin, rect.top - popHeight - 4);
    }

    setCoords({ top, left, ready: true });
  };

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => ({ ...prev, ready: false }));
      return;
    }
    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, align, minWidth]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        anchorRef.current?.contains(target)
      ) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        anchorRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popoverRef}
      role={role}
      aria-label={ariaLabel}
      dir="rtl"
      style={{
        position: 'fixed',
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        minWidth: `${Math.min(minWidth, typeof window !== 'undefined' ? window.innerWidth - 16 : minWidth)}px`,
        maxWidth: `${Math.min(maxWidth, typeof window !== 'undefined' ? window.innerWidth - 16 : maxWidth)}px`,
        visibility: coords.ready ? 'visible' : 'hidden',
      }}
      className={`z-[9999] rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xl ${className}`}
    >
      {children}
    </div>,
    document.body
  );
}
