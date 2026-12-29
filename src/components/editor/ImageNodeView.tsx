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
    align = 'center',
    wrap = 'inline',
    borderWidth = 0,
    borderColor = '#cbd5e1',
  } = node.attrs;

  const startResize = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const img = imgRef.current;
    if (!img) return;
    const parentWidth = img.parentElement?.parentElement?.clientWidth || 600;
    const startX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const startWidth = img.getBoundingClientRect().width;

    const onMove = (ev: MouseEvent | TouchEvent) => {
      const currX = 'touches' in ev ? ev.touches[0].clientX : ev.clientX;
      // In RTL, dragging left increases width on the left handle, dragging right decreases
      const delta = startX - currX;
      const newPx = Math.max(80, Math.min(parentWidth, startWidth + delta));
      const pct = Math.round((newPx / parentWidth) * 100);
      updateAttributes({ width: `${Math.max(15, Math.min(100, pct))}%` });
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

  const containerStyle: React.CSSProperties =
    wrap === 'float-right'
      ? { float: 'right', marginLeft: '14px', marginBottom: '8px', width }
      : wrap === 'float-left'
        ? { float: 'left', marginRight: '14px', marginBottom: '8px', width }
        : {
            display: 'flex',
            justifyContent:
              align === 'right'
                ? 'flex-start'
                : align === 'left'
                  ? 'flex-end'
                  : 'center',
            margin: '8px 0',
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
        style={{ width: wrap === 'inline' ? width : '100%' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          className="block w-full h-auto rounded-sm"
          style={{
            border: borderWidth ? `${borderWidth}px solid ${borderColor}` : 'none',
          }}
        />

        {selected && (
          <>
            {/* Corner resize handle */}
            <div
              onMouseDown={startResize}
              onTouchStart={startResize}
              title="کشیدن برای تغییر اندازه تصویر"
              className="absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-white bg-[#2B579A] shadow"
            />

            {/* Floating mini toolbar */}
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
                    wrap: wrap === 'float-right' ? 'float-left' : wrap === 'float-left' ? 'inline' : 'float-right',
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
