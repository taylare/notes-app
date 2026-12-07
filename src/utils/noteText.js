// Helpers that read a note's rich text document (Tiptap JSON) without needing an editor.
// The list, search and gallery all work from the small summary built here, so they
// never have to walk the whole document while you scroll.

const TAG_PATTERN = /(^|\s)#([\p{L}\p{N}_-]+)/gu;
const SNIPPET_LENGTH = 110;
const GALLERY_LINES = 6;

export const START_STYLES = {
  title: { type: 'heading', attrs: { level: 1 } },
  heading: { type: 'heading', attrs: { level: 2 } },
  body: { type: 'paragraph' },
};

/** A blank note whose first line is already in the chosen style. */
export function emptyDoc(startStyle = 'title') {
  return { type: 'doc', content: [START_STYLES[startStyle] ?? START_STYLES.title] };
}

/** Plain text of one node, with line breaks turned into spaces. */
function textOf(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return ' ';
  return (node.content ?? []).map(textOf).join('');
}

// Block types that hold their own line of text
const TEXT_BLOCKS = new Set(['paragraph', 'heading', 'codeBlock']);

/** Walks the document and collects each line of text, plus tasks and the first image. */
function collect(node, summary) {
  if (!node) return;

  if (node.type === 'taskItem') {
    summary.taskTotal += 1;
    if (node.attrs?.checked) summary.taskDone += 1;
  }
  if (node.type === 'image' && !summary.thumb) summary.thumb = node.attrs?.src ?? null;
  if (node.type === 'image') summary.imageCount += 1;

  if (TEXT_BLOCKS.has(node.type)) {
    const line = textOf(node).trim();
    if (line) summary.lines.push(line);
    return;
  }
  (node.content ?? []).forEach((child) => collect(child, summary));
}

export function extractTags(text) {
  const found = new Set();
  for (const match of text.matchAll(TAG_PATTERN)) found.add(match[2].toLowerCase());
  return [...found];
}

/** Builds everything the interface needs to show a note without opening it. */
export function describeNote(doc) {
  const summary = { lines: [], taskTotal: 0, taskDone: 0, thumb: null, imageCount: 0 };
  collect(doc, summary);

  const [title = '', ...rest] = summary.lines;
  const text = summary.lines.join('\n');

  return {
    title: title || 'New Note',
    snippet: rest.join(' ').slice(0, SNIPPET_LENGTH),
    galleryLines: rest.slice(0, GALLERY_LINES),
    text,
    tags: extractTags(text),
    taskTotal: summary.taskTotal,
    taskDone: summary.taskDone,
    thumb: summary.thumb,
    // A note with no words, tasks or photos is thrown away when you leave it
    isEmpty: summary.lines.length === 0 && summary.taskTotal === 0 && summary.imageCount === 0,
  };
}

/**
 * The editor adds an empty paragraph after the last block when it opens a note.
 * That is not a real edit, so comparisons ignore it.
 */
export function withoutTrailingBlank(doc) {
  const content = doc?.content ?? [];
  const last = content[content.length - 1];
  const isBlank = last?.type === 'paragraph' && !(last.content ?? []).length;
  return isBlank && content.length > 1 ? { ...doc, content: content.slice(0, -1) } : doc;
}

export function sameContent(first, second) {
  return JSON.stringify(withoutTrailingBlank(first)) === JSON.stringify(withoutTrailingBlank(second));
}

/** Every checklist item in the document, with its position, for "check all" style actions. */
export function listTaskItems(doc) {
  const items = [];
  doc.descendants((node, position) => {
    if (node.type.name === 'taskItem') items.push({ node, position });
  });
  return items;
}
