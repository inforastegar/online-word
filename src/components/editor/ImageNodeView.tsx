'use client';

import React, { useRef } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Square,
  Trash2,
  WrapText,
} from 'lucide-react';

export default function ImageNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const {
    src,
    alt = '',
    width = '65%',
    widthPx = null,
    heightPx = null,
    align = 'center',
    wrap = 'inline',
    borderWidth = 0,
    borderColor = '#cbd5e1',
  } = node.attrs;

  const hasExactPx = typeof widthPx === 'number' && widthPx > 0;
  const hasExactHeight = typeof heightPx === 'number' && heightPx > 0;

  const startResize = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const img = imgRef.current;
    if (!img) return;
    const parentWidth = img.closest('.ProseMirror')?.clientWidth || 600;
    const startX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const rect = img.getBoundingClientRect();
    const startWidth = rect.width;
    const aspectRatio = rect.height > 0 ? rect.width / rect.height : 1;

    const onMove = (ev: MouseEvent | TouchEvent) => {
      const currX = 'touches' in ev ? ev.touches[0].clientX : ev.clientX;
      const delta = startX - currX;
      const newPx = Math.round(Math.max(48, Math.min(parentWidth, startWidth + delta)));
      const newHeightPx = Math.round(newPx / aspectRatio);
      const pct = Math.round((newPx / parentWidth) * 100);
      updateAttributes({
        widthPx: newPx,
        heightPx: newHeightPx,
        width: `${Math.max(10, Math.min(100, pct))}%`,
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onUp);
  };

  const resolvedWidthCss = hasExactPx ? `${widthPx}px` : width;

  const containerStyle: React.CSSProperties =
    wrap === 'float-right'
      ? {
          float: 'right',
          marginLeft: '14px',
          marginBottom: '8px',
          marginTop: '4px',
          width: resolvedWidthCss,
          maxWidth: '100%',
        }
      : wrap === 'float-left'
        ? {
            float: 'left',
            marginRight: '14px',
            marginBottom: '8px',
            marginTop: '4px',
            width: resolvedWidthCss,
            maxWidth: '100%',
          }
        : {
            display: 'flex',
            justifyContent:
              align === 'right'
                ? 'flex-start'
                : align === 'left'
                  ? 'flex-end'
                  : 'center',
            margin: '6px 0',
            width: '100%',
          };

  const innerBoxStyle: React.CSSProperties =
    wrap === 'inline'
      ? { width: resolvedWidthCss, maxWidth: '100%' }
      : { width: '100%', maxWidth: '100%' };

  const imgStyle: React.CSSProperties = {
    border: borderWidth ? `${borderWidth}px solid ${borderColor}` : 'none',
    width: '100%',
    height: hasExactPx && hasExactHeight ? 'auto' : 'auto',
    aspectRatio:
      hasExactPx && hasExactHeight ? `${widthPx} / ${heightPx}` : undefined,
    objectFit: 'contain',
  };

  return (
    <NodeViewWrapper
      as="div"
      style={containerStyle}
      className="word-image-wrapper relative group select-none"
      data-drag-handle=""
    >
      <div
        className={`relative inline-block transition-all ${
          selected ? 'ring-2 ring-[#2B579A] ring-offset-1' : ''
        }`}
        style={innerBoxStyle}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          className="block rounded-xs"
          style={imgStyle}
        />

        {selected && (
          <>
            <div
              onMouseDown={startResize}
              onTouchStart={startResize}
              title="کشیدن برای تغییر اندازه تصویر"
              className="absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-white bg-[#2B579A] shadow"
            />

            <div
              contentEditable={false}
              className="absolute -top-9 right-0 z-20 flex items-center gap-1 rounded border border-slate-300 bg-white/95 px-1.5 py-1 text-slate-700 shadow-md backdrop-blur"
            >
              <button
                type="button"
                onClick={() => updateAttributes({ wrap: 'inline', align: 'right' })}
                className={`rounded p-1 hover:bg-slate-100 ${wrap === 'inline' && align === 'right' ? 'bg-blue-100 text-[#2B579A]' : ''}`}
                title="راست‌چین"
              >
                <AlignRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateAttributes({ wrap: 'inline', align: 'center' })}
                className={`rounded p-1 hover:bg-slate-100 ${wrap === 'inline' && align === 'center' ? 'bg-blue-100 text-[#2B579A]' : ''}`}
                title="وسط‌چین"
              >
                <AlignCenter className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateAttributes({ wrap: 'inline', align: 'left' })}
                className={`rounded p-1 hover:bg-slate-100 ${wrap === 'inline' && align === 'left' ? 'bg-blue-100 text-[#2B579A]' : ''}`}
                title="چپ‌چین"
              >
                <AlignLeft className="h-3.5 w-3.5" />
              </button>
              <span className="mx-0.5 h-3.5 w-px bg-slate-200" />
              <button
                type="button"
                onClick={() =>
                  updateAttributes({
                    wrap:
                      wrap === 'float-right'
                        ? 'float-left'
                        : wrap === 'float-left'
                          ? 'inline'
                          : 'float-right',
                  })
                }
                className={`rounded p-1 hover:bg-slate-100 ${wrap !== 'inline' ? 'bg-blue-100 text-[#2B579A]' : ''}`}
                title="قرارگیری در میان متن (Wrap Text)"
              >
                <WrapText className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateAttributes({
                    borderWidth: borderWidth ? 0 : 2,
                    borderColor: '#94a3b8',
                  })
                }
                className={`rounded p-1 hover:bg-slate-100 ${borderWidth ? 'bg-blue-100 text-[#2B579A]' : ''}`}
                title="کادر دور تصویر"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
              <span className="mx-0.5 h-3.5 w-px bg-slate-200" />
              <button
                type="button"
                onClick={() => deleteNode()}
                className="rounded p-1 text-red-600 hover:bg-red-50"
                title="حذف تصویر"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    </NodeViewWrapper>
  );
}
