import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';

const HASHTAG_PATTERN = /(^|\s)(#[\p{L}\p{N}_-]+)/gu;

/**
 * Colours #tags as you type them and opens the tag when clicked.
 * A decoration only paints the text, so nothing is stored in the note itself.
 */
export const HashtagHighlight = Extension.create({
  name: 'hashtagHighlight',

  addOptions() {
    return { onTagClick: () => {} };
  },

  addProseMirrorPlugins() {
    const { onTagClick } = this.options;

    return [
      new Plugin({
        key: new PluginKey('hashtagHighlight'),
        props: {
          decorations(state) {
            const decorations = [];
            state.doc.descendants((node, position, parent) => {
              if (!node.isText || parent?.type.name === 'codeBlock') return;
              for (const match of node.text.matchAll(HASHTAG_PATTERN)) {
                const start = position + match.index + match[1].length;
                decorations.push(Decoration.inline(start, start + match[2].length, { class: 'hashtag' }));
              }
            });
            return DecorationSet.create(state.doc, decorations);
          },
          handleClick(view, position, event) {
            const tagElement = event.target.closest?.('.hashtag');
            if (!tagElement) return false;
            onTagClick(tagElement.textContent.replace('#', '').toLowerCase());
            return true;
          },
        },
      }),
    ];
  },
});

export const findKey = new PluginKey('findInNote');

/** Finds every place the search text appears in the document. */
function findMatches(doc, query) {
  const matches = [];
  const needle = query.trim().toLowerCase();
  if (!needle) return matches;

  doc.descendants((node, position) => {
    if (!node.isText) return;
    const haystack = node.text.toLowerCase();
    let from = haystack.indexOf(needle);
    while (from !== -1) {
      matches.push({ from: position + from, to: position + from + needle.length });
      from = haystack.indexOf(needle, from + needle.length);
    }
  });
  return matches;
}

/**
 * Highlights matches for "Find in Note". Send { query, activeIndex } with
 * transaction.setMeta(findKey, ...) to change what is highlighted.
 */
export const FindInNote = Extension.create({
  name: 'findInNote',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: findKey,
        state: {
          init: () => ({ query: '', activeIndex: 0, matches: [] }),
          apply(transaction, previous, oldState, newState) {
            const change = transaction.getMeta(findKey);
            if (!change && !transaction.docChanged) return previous;

            const query = change ? change.query : previous.query;
            const matches = findMatches(newState.doc, query);
            const requested = change ? change.activeIndex : previous.activeIndex;
            const activeIndex = matches.length ? Math.min(Math.max(requested, 0), matches.length - 1) : 0;
            return { query, activeIndex, matches };
          },
        },
        props: {
          decorations(state) {
            const { matches, activeIndex } = findKey.getState(state);
            if (!matches.length) return DecorationSet.empty;
            return DecorationSet.create(
              state.doc,
              matches.map((match, index) =>
                Decoration.inline(match.from, match.to, {
                  class: index === activeIndex ? 'find-match is-active' : 'find-match',
                }),
              ),
            );
          },
        },
      }),
    ];
  },
});

/** Everything a note can contain. */
export function buildExtensions({ onTagClick }) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: 'https' },
    }),
    TaskList,
    // Nested lets a checklist have sub-items, like Apple Notes
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({ allowBase64: true }),
    Highlight.configure({ multicolor: true }),
    Placeholder.configure({
      placeholder: ({ node, pos, editor }) => {
        if (pos === 0) return 'Title';
        if (node.type.name === 'heading') return 'Heading';
        // A gentle nudge on the first body line only
        if (node.type.name === 'paragraph' && editor.state.doc.childCount <= 2) return 'Start writing...';
        return '';
      },
    }),
    HashtagHighlight.configure({ onTagClick }),
    FindInNote,
  ];
}

// -------------------------------------------------------------------- photos --
const MAX_PHOTO_SIDE_PX = 1280;
const PHOTO_QUALITY = 0.82;

/** Shrinks a photo before it goes into the note, so notes stay light. Resolves to a data URL. */
export async function shrinkPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_PHOTO_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext('2d');
  // JPEG has no transparency, so a white backing stops transparent PNGs turning black
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', PHOTO_QUALITY);
}

export const HIGHLIGHT_COLORS = [
  { label: 'Pink', value: '#ffc9de' },
  { label: 'Peach', value: '#ffdcb8' },
  { label: 'Butter', value: '#fff3a8' },
  { label: 'Mint', value: '#bdf0d4' },
  { label: 'Sky', value: '#c4e4ff' },
  { label: 'Lilac', value: '#e0d2ff' },
];
