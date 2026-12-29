import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import ImageNodeView from '@/components/editor/ImageNodeView';
import { toPersianDigits } from '@/lib/persian';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (size: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
    fontWeight: {
      setFontWeight: (weight: string) => ReturnType;
      unsetFontWeight: () => ReturnType;
    };
    letterSpacing: {
      setLetterSpacing: (spacing: string) => ReturnType;
      unsetLetterSpacing: () => ReturnType;
    };
    paragraphFormatting: {
      setDirection: (dir: 'rtl' | 'ltr') => ReturnType;
      setLineHeight: (lineHeight: string) => ReturnType;
      setParagraphSpacing: (spaceBefore: string | null, spaceAfter: string | null) => ReturnType;
      increaseIndent: () => ReturnType;
      decreaseIndent: () => ReturnType;
      setParagraphShading: (color: string | null) => ReturnType;
    };
    pageBreak: {
      insertPageBreak: () => ReturnType;
    };
    sectionBreak: {
      insertSectionBreak: (columns?: number) => ReturnType;
    };
    dynamicField: {
      insertDynamicField: (fieldType: 'jalaliDate' | 'pageNumber' | 'totalPages' | 'docTitle', displayValue: string) => ReturnType;
    };
    footnoteRef: {
      insertFootnoteRef: (id: string, number: number) => ReturnType;
    };
    bookmarkNode: {
      insertBookmark: (name: string) => ReturnType;
    };
    textBox: {
      insertTextBox: (initialText?: string) => ReturnType;
    };
    shapeBlock: {
      insertShape: (shapeType: 'rectangle' | 'rounded' | 'circle' | 'line' | 'arrow', fill?: string, stroke?: string, label?: string) => ReturnType;
    };
    mathFormula: {
      insertMathFormula: (formula: string) => ReturnType;
    };
    tableOfContents: {
      insertTableOfContents: () => ReturnType;
    };
    commentMark: {
      setComment: (commentId: string) => ReturnType;
      unsetComment: () => ReturnType;
    };
    searchHighlight: {
      setSearchTerm: (term: string, matchCase?: boolean) => ReturnType;
      nextSearchMatch: () => ReturnType;
      prevSearchMatch: () => ReturnType;
      replaceCurrentMatch: (replacement: string) => ReturnType;
      replaceAllMatches: (replacement: string) => ReturnType;
      clearSearch: () => ReturnType;
    };
  }
}

// 1. FontSize extension on textStyle
export const FontSize = Extension.create({
  name: 'fontSize',
  addOptions() {
    return { types: ['textStyle'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize || null,
            renderHTML: (attributes) => {
              if (!attributes.fontSize) return {};
              return { style: `font-size: ${attributes.fontSize}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontSize:
        (fontSize: string) =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

// 2. Exact FontWeight extension (100..900) on textStyle
export const FontWeight = Extension.create({
  name: 'fontWeight',
  addOptions() {
    return { types: ['textStyle'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontWeight: {
            default: null,
            parseHTML: (element) => element.style.fontWeight || null,
            renderHTML: (attributes) => {
              if (!attributes.fontWeight) return {};
              return { style: `font-weight: ${attributes.fontWeight}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontWeight:
        (fontWeight: string) =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontWeight }).run(),
      unsetFontWeight:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontWeight: null }).removeEmptyTextStyle().run(),
    };
  },
});

// 3. LetterSpacing extension on textStyle
export const LetterSpacing = Extension.create({
  name: 'letterSpacing',
  addOptions() {
    return { types: ['textStyle'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          letterSpacing: {
            default: null,
            parseHTML: (element) => element.style.letterSpacing || null,
            renderHTML: (attributes) => {
              if (!attributes.letterSpacing) return {};
              return { style: `letter-spacing: ${attributes.letterSpacing}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setLetterSpacing:
        (letterSpacing: string) =>
        ({ chain }) =>
          chain().setMark('textStyle', { letterSpacing }).run(),
      unsetLetterSpacing:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { letterSpacing: null }).removeEmptyTextStyle().run(),
    };
  },
});

// 4. ParagraphFormatting (dir RTL/LTR, lineHeight, spaceBefore/After, indentLevel, shading)
export const ParagraphFormatting = Extension.create({
  name: 'paragraphFormatting',
  addOptions() {
    return {
      types: ['paragraph', 'heading', 'blockquote', 'bulletList', 'orderedList'],
    };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          dir: {
            default: null,
            parseHTML: (el) => el.getAttribute('dir') || null,
            renderHTML: (attrs) => (attrs.dir ? { dir: attrs.dir } : {}),
          },
          lineHeight: {
            default: null,
            parseHTML: (el) => el.style.lineHeight || null,
            renderHTML: (attrs) =>
              attrs.lineHeight ? { style: `line-height: ${attrs.lineHeight}` } : {},
          },
          spaceBefore: {
            default: null,
            parseHTML: (el) => el.style.marginTop || null,
            renderHTML: (attrs) =>
              attrs.spaceBefore ? { style: `margin-top: ${attrs.spaceBefore}` } : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => el.style.marginBottom || null,
            renderHTML: (attrs) =>
              attrs.spaceAfter ? { style: `margin-bottom: ${attrs.spaceAfter}` } : {},
          },
          indentLevel: {
            default: 0,
            parseHTML: (el) => Number(el.getAttribute('data-indent') || 0),
            renderHTML: (attrs) => {
              const lvl = Number(attrs.indentLevel || 0);
              if (!lvl) return {};
              return {
                'data-indent': String(lvl),
                style: `padding-inline-start: ${lvl * 24}px`,
              };
            },
          },
          shading: {
            default: null,
            parseHTML: (el) => el.style.backgroundColor || null,
            renderHTML: (attrs) =>
              attrs.shading
                ? { style: `background-color: ${attrs.shading}; padding: 2px 6px; border-radius: 2px` }
                : {},
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setDirection:
        (dir: 'rtl' | 'ltr') =>
        ({ commands, state }) => {
          const { from, to } = state.selection;
          let handled = false;
          state.doc.nodesBetween(from, to, (node) => {
            if (this.options.types.includes(node.type.name)) {
              commands.updateAttributes(node.type.name, { dir });
              handled = true;
            }
          });
          if (!handled) {
            commands.updateAttributes('paragraph', { dir });
          }
          // Also align naturally when switching direction
          commands.setTextAlign(dir === 'rtl' ? 'right' : 'left');
          return true;
        },
      setLineHeight:
        (lineHeight: string) =>
        ({ commands }) => {
          commands.updateAttributes('paragraph', { lineHeight });
          commands.updateAttributes('heading', { lineHeight });
          return true;
        },
      setParagraphSpacing:
        (spaceBefore: string | null, spaceAfter: string | null) =>
        ({ commands }) => {
          commands.updateAttributes('paragraph', { spaceBefore, spaceAfter });
          commands.updateAttributes('heading', { spaceBefore, spaceAfter });
          return true;
        },
      increaseIndent:
        () =>
        ({ state, commands }) => {
          const { $from } = state.selection;
          const node = $from.parent;
          const current = Number(node.attrs.indentLevel || 0);
          const next = Math.min(8, current + 1);
          return commands.updateAttributes(node.type.name, { indentLevel: next });
        },
      decreaseIndent:
        () =>
        ({ state, commands }) => {
          const { $from } = state.selection;
          const node = $from.parent;
          const current = Number(node.attrs.indentLevel || 0);
          const next = Math.max(0, current - 1);
          return commands.updateAttributes(node.type.name, { indentLevel: next });
        },
      setParagraphShading:
        (color: string | null) =>
        ({ commands }) => {
          commands.updateAttributes('paragraph', { shading: color });
          commands.updateAttributes('heading', { shading: color });
          return true;
        },
    };
  },
});

// 5. Explicit PageBreak node
export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-page-break]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-page-break': 'true',
        class: 'word-page-break',
        contenteditable: 'false',
      }),
      ['span', { class: 'word-page-break-label' }, 'شکست صفحه (Page Break)'],
    ];
  },
  addCommands() {
    return {
      insertPageBreak:
        () =>
        ({ chain }) =>
          chain()
            .insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }])
            .run(),
    };
  },
});

// 6. SectionBreak node
export const SectionBreak = Node.create({
  name: 'sectionBreak',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      columns: { default: 1 },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-section-break]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const cols = node.attrs.columns || 1;
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-section-break': 'true',
        'data-columns': String(cols),
        class: 'word-section-break',
        contenteditable: 'false',
      }),
      ['span', { class: 'word-section-break-label' }, `شکست بخش (Section Break • ${toPersianDigits(String(cols))} ستونه)`],
    ];
  },
  addCommands() {
    return {
      insertSectionBreak:
        (columns = 1) =>
        ({ chain }) =>
          chain()
            .insertContent([{ type: 'sectionBreak', attrs: { columns } }, { type: 'paragraph' }])
            .run(),
    };
  },
});

// 7. Dynamic inline field (Jalali Date, Page Number, Total Pages, Title)
export const DynamicField = Node.create({
  name: 'dynamicField',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      fieldType: { default: 'jalaliDate' },
      displayValue: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-dynamic-field]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-dynamic-field': node.attrs.fieldType,
        class: 'word-dynamic-field',
      }),
      node.attrs.displayValue || '',
    ];
  },
  addCommands() {
    return {
      insertDynamicField:
        (fieldType, displayValue) =>
        ({ chain }) =>
          chain()
            .insertContent({
              type: 'dynamicField',
              attrs: { fieldType, displayValue },
            })
            .run(),
    };
  },
});

// 8. Resizable Image with NodeView (supports exact Word px dimensions + responsive % fallback)
export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: '65%' },
      widthPx: { default: null },
      heightPx: { default: null },
      align: { default: 'center' },
      wrap: { default: 'inline' },
      borderWidth: { default: 0 },
      borderColor: { default: '#cbd5e1' },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
});

// 9. Enhanced Table Cell & Header (backgroundColor, borderColor, verticalAlign)
export const EnhancedTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (el) => el.style.backgroundColor || null,
        renderHTML: (attrs) =>
          attrs.backgroundColor ? { style: `background-color: ${attrs.backgroundColor}` } : {},
      },
      borderColor: {
        default: null,
        parseHTML: (el) => el.style.borderColor || null,
        renderHTML: (attrs) =>
          attrs.borderColor ? { style: `border-color: ${attrs.borderColor}` } : {},
      },
      verticalAlign: {
        default: 'top',
        parseHTML: (el) => el.style.verticalAlign || 'top',
        renderHTML: (attrs) =>
          attrs.verticalAlign ? { style: `vertical-align: ${attrs.verticalAlign}` } : {},
      },
    };
  },
});

export const EnhancedTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: '#e8eef7',
        parseHTML: (el) => el.style.backgroundColor || '#e8eef7',
        renderHTML: (attrs) =>
          attrs.backgroundColor ? { style: `background-color: ${attrs.backgroundColor}` } : {},
      },
      borderColor: {
        default: null,
        parseHTML: (el) => el.style.borderColor || null,
        renderHTML: (attrs) =>
          attrs.borderColor ? { style: `border-color: ${attrs.borderColor}` } : {},
      },
      verticalAlign: {
        default: 'middle',
        parseHTML: (el) => el.style.verticalAlign || 'middle',
        renderHTML: (attrs) =>
          attrs.verticalAlign ? { style: `vertical-align: ${attrs.verticalAlign}` } : {},
      },
    };
  },
});

// 10. Footnote Reference inline node
export const FootnoteRef = Node.create({
  name: 'footnoteRef',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      footnoteId: { default: '' },
      number: { default: 1 },
    };
  },
  parseHTML() {
    return [{ tag: 'sup[data-footnote-id]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      'sup',
      mergeAttributes(HTMLAttributes, {
        'data-footnote-id': node.attrs.footnoteId,
        class: 'word-footnote-ref',
      }),
      `[${toPersianDigits(String(node.attrs.number))}]`,
    ];
  },
  addCommands() {
    return {
      insertFootnoteRef:
        (footnoteId: string, number: number) =>
        ({ chain }) =>
          chain()
            .insertContent({
              type: 'footnoteRef',
              attrs: { footnoteId, number },
            })
            .run(),
    };
  },
});

// 11. Bookmark Anchor inline node
export const BookmarkNode = Node.create({
  name: 'bookmarkNode',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      name: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-bookmark]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        id: `bm-${node.attrs.name}`,
        'data-bookmark': node.attrs.name,
        class: 'word-bookmark-pill',
        title: `نشانک: ${node.attrs.name}`,
      }),
      `🔖 ${node.attrs.name}`,
    ];
  },
  addCommands() {
    return {
      insertBookmark:
        (name: string) =>
        ({ chain }) =>
          chain()
            .insertContent({ type: 'bookmarkNode', attrs: { name } })
            .run(),
    };
  },
});

// 12. TextBox Block Node
export const TextBoxNode = Node.create({
  name: 'textBox',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      borderColor: { default: '#2B579A' },
      backgroundColor: { default: '#f8fafc' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-text-box]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-text-box': 'true',
        class: 'word-text-box',
        style: `border: 1.5px solid ${node.attrs.borderColor}; background-color: ${node.attrs.backgroundColor}; padding: 10px 14px; border-radius: 4px; margin: 10px 0;`,
      }),
      0,
    ];
  },
  addCommands() {
    return {
      insertTextBox:
        (initialText = 'متن داخل کادر متنی...') =>
        ({ chain }) =>
          chain()
            .insertContent({
              type: 'textBox',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: initialText }] }],
            })
            .run(),
    };
  },
});

// 13. Simple Shape Block Node
export const ShapeNode = Node.create({
  name: 'shapeBlock',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      shapeType: { default: 'rectangle' },
      fill: { default: '#e8eef7' },
      stroke: { default: '#2B579A' },
      label: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-shape-type]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const { shapeType, fill, stroke, label } = node.attrs;
    const isLine = shapeType === 'line' || shapeType === 'arrow';
    const radius = shapeType === 'circle' ? '9999px' : shapeType === 'rounded' ? '12px' : '2px';
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-shape-type': shapeType,
        class: 'word-shape-block',
        contenteditable: 'false',
        style: isLine
          ? `height: 3px; background: ${stroke}; margin: 14px 0; position: relative;`
          : `display: flex; align-items: center; justify-content: center; min-height: 64px; max-width: ${shapeType === 'circle' ? '110px' : '320px'}; margin: 12px auto; padding: 10px 16px; background: ${fill}; border: 2px solid ${stroke}; border-radius: ${radius}; color: #1e293b; font-size: 11pt;`,
      }),
      isLine ? (shapeType === 'arrow' ? '◀' : '') : label || 'شکل',
    ];
  },
  addCommands() {
    return {
      insertShape:
        (shapeType, fill = '#e8eef7', stroke = '#2B579A', label = '') =>
        ({ chain }) =>
          chain()
            .insertContent([
              { type: 'shapeBlock', attrs: { shapeType, fill, stroke, label } },
              { type: 'paragraph' },
            ])
            .run(),
    };
  },
});

// 14. Math Formula Node (offline, zero-CDN)
export const MathNode = Node.create({
  name: 'mathFormula',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      formula: { default: 'E = mc^2' },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-math-formula]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-math-formula': node.attrs.formula,
        dir: 'ltr',
        class: 'word-math-formula',
      }),
      node.attrs.formula,
    ];
  },
  addCommands() {
    return {
      insertMathFormula:
        (formula: string) =>
        ({ chain }) =>
          chain()
            .insertContent({ type: 'mathFormula', attrs: { formula } })
            .run(),
    };
  },
});

// 15. Auto Table of Contents block
export const TableOfContentsNode = Node.create({
  name: 'tableOfContents',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      items: { default: [] as Array<{ level: number; text: string }> },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-toc]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const items: Array<{ level: number; text: string }> = Array.isArray(node.attrs.items)
      ? node.attrs.items
      : [];
    const listChildren =
      items.length > 0
        ? items.map((item, idx) => [
            'div',
            {
              class: 'word-toc-item',
              style: `padding-inline-start: ${(item.level - 1) * 18}px; display: flex; justify-content: space-between; font-size: ${item.level === 1 ? '11pt' : '10pt'}; font-weight: ${item.level === 1 ? '600' : '400'}; margin: 3px 0;`,
            },
            ['span', {}, `${toPersianDigits(String(idx + 1))}. ${item.text}`],
            ['span', { class: 'word-toc-dots' }, ''],
          ])
        : [['div', { style: 'color:#64748b;font-size:10pt' }, 'هنوز تیتری (Heading 1-3) در سند ثبت نشده است.']];

    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-toc': 'true',
        class: 'word-toc-block',
        contenteditable: 'false',
      }),
      ['div', { class: 'word-toc-title' }, 'فهرست مطالب'],
      ...listChildren,
    ];
  },
  addCommands() {
    return {
      insertTableOfContents:
        () =>
        ({ state, chain }) => {
          const headings: Array<{ level: number; text: string }> = [];
          state.doc.descendants((n) => {
            if (n.type.name === 'heading' && n.textContent.trim()) {
              headings.push({
                level: Number(n.attrs.level || 1),
                text: n.textContent.trim(),
              });
            }
          });
          return chain()
            .insertContent([
              { type: 'tableOfContents', attrs: { items: headings } },
              { type: 'paragraph' },
            ])
            .run();
        },
    };
  },
});

// 16. Comment Mark
export const CommentMark = Mark.create({
  name: 'commentMark',
  addAttributes() {
    return {
      commentId: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-comment-id]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-comment-id': HTMLAttributes.commentId,
        class: 'word-comment-highlight',
      }),
      0,
    ];
  },
  addCommands() {
    return {
      setComment:
        (commentId: string) =>
        ({ chain }) =>
          chain().setMark(this.name, { commentId }).run(),
      unsetComment:
        () =>
        ({ chain }) =>
          chain().unsetMark(this.name).run(),
    };
  },
});

// 17. Search & Replace ProseMirror Plugin
export interface SearchState {
  term: string;
  matchCase: boolean;
  matches: Array<{ from: number; to: number }>;
  activeIndex: number;
}

export const searchPluginKey = new PluginKey<SearchState>('wordSearchHighlight');

function findMatchesInDoc(
  doc: import('@tiptap/pm/model').Node,
  term: string,
  matchCase: boolean
): Array<{ from: number; to: number }> {
  const results: Array<{ from: number; to: number }> = [];
  if (!term) return results;
  const needle = matchCase ? term : term.toLowerCase();

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const haystack = matchCase ? node.text : node.text.toLowerCase();
    let idx = haystack.indexOf(needle);
    while (idx !== -1) {
      results.push({ from: pos + idx, to: pos + idx + term.length });
      idx = haystack.indexOf(needle, idx + Math.max(1, term.length));
    }
  });
  return results;
}

export const SearchHighlight = Extension.create({
  name: 'searchHighlight',
  addProseMirrorPlugins() {
    return [
      new Plugin<SearchState>({
        key: searchPluginKey,
        state: {
          init: () => ({ term: '', matchCase: false, matches: [], activeIndex: 0 }),
          apply(tr, prev) {
            const meta = tr.getMeta(searchPluginKey) as Partial<SearchState> | undefined;
            if (meta) {
              const term = meta.term !== undefined ? meta.term : prev.term;
              const matchCase = meta.matchCase !== undefined ? meta.matchCase : prev.matchCase;
              const matches = findMatchesInDoc(tr.doc, term, matchCase);
              let activeIndex = meta.activeIndex !== undefined ? meta.activeIndex : prev.activeIndex;
              if (matches.length === 0) activeIndex = 0;
              else activeIndex = ((activeIndex % matches.length) + matches.length) % matches.length;
              return { term, matchCase, matches, activeIndex };
            }
            if (tr.docChanged && prev.term) {
              const matches = findMatchesInDoc(tr.doc, prev.term, prev.matchCase);
              const activeIndex = matches.length ? Math.min(prev.activeIndex, matches.length - 1) : 0;
              return { ...prev, matches, activeIndex };
            }
            return prev;
          },
        },
        props: {
          decorations(state) {
            const pluginState = searchPluginKey.getState(state);
            if (!pluginState || pluginState.matches.length === 0) return DecorationSet.empty;
            const decos = pluginState.matches.map((m, i) =>
              Decoration.inline(m.from, m.to, {
                class: i === pluginState.activeIndex ? 'word-search-match-active' : 'word-search-match',
              })
            );
            return DecorationSet.create(state.doc, decos);
          },
        },
      }),
    ];
  },
  addCommands() {
    return {
      setSearchTerm:
        (term: string, matchCase = false) =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(searchPluginKey, { term, matchCase, activeIndex: 0 });
            dispatch(tr);
          }
          return true;
        },
      nextSearchMatch:
        () =>
        ({ state, tr, dispatch }) => {
          const st = searchPluginKey.getState(state);
          if (!st || st.matches.length === 0) return false;
          const nextIdx = (st.activeIndex + 1) % st.matches.length;
          if (dispatch) {
            tr.setMeta(searchPluginKey, { activeIndex: nextIdx });
            dispatch(tr);
          }
          return true;
        },
      prevSearchMatch:
        () =>
        ({ state, tr, dispatch }) => {
          const st = searchPluginKey.getState(state);
          if (!st || st.matches.length === 0) return false;
          const prevIdx = (st.activeIndex - 1 + st.matches.length) % st.matches.length;
          if (dispatch) {
            tr.setMeta(searchPluginKey, { activeIndex: prevIdx });
            dispatch(tr);
          }
          return true;
        },
      replaceCurrentMatch:
        (replacement: string) =>
        ({ state, tr, dispatch }) => {
          const st = searchPluginKey.getState(state);
          if (!st || st.matches.length === 0) return false;
          const target = st.matches[st.activeIndex];
          if (!target) return false;
          if (dispatch) {
            tr.insertText(replacement, target.from, target.to);
            dispatch(tr);
          }
          return true;
        },
      replaceAllMatches:
        (replacement: string) =>
        ({ state, tr, dispatch }) => {
          const st = searchPluginKey.getState(state);
          if (!st || st.matches.length === 0) return false;
          if (dispatch) {
            // Replace in reverse order to keep offsets valid
            for (let i = st.matches.length - 1; i >= 0; i -= 1) {
              const m = st.matches[i];
              tr.insertText(replacement, m.from, m.to);
            }
            dispatch(tr);
          }
          return true;
        },
      clearSearch:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(searchPluginKey, { term: '', activeIndex: 0 });
            dispatch(tr);
          }
          return true;
        },
    };
  },
});
