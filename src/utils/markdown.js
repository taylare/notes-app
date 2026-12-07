// Turns a note into Markdown so it can be shared or downloaded and opened anywhere.
// Photos are skipped because they are stored inside the note and would make the file huge.

function inline(node) {
  if (node.type === 'hardBreak') return '  \n';
  if (node.type !== 'text') return (node.content ?? []).map(inline).join('');

  let text = node.text ?? '';
  const marks = (node.marks ?? []).map((mark) => mark.type);
  if (marks.includes('code')) text = `\`${text}\``;
  if (marks.includes('bold')) text = `**${text}**`;
  if (marks.includes('italic')) text = `*${text}*`;
  if (marks.includes('strike')) text = `~~${text}~~`;
  const link = (node.marks ?? []).find((mark) => mark.type === 'link');
  if (link) text = `[${text}](${link.attrs.href})`;
  return text;
}

function blockText(node) {
  return (node.content ?? []).map(inline).join('');
}

function renderList(node, depth) {
  const indent = '  '.repeat(depth);
  return (node.content ?? [])
    .map((item, index) => {
      let marker = '-';
      if (node.type === 'orderedList') marker = `${(node.attrs?.start ?? 1) + index}.`;
      if (node.type === 'taskList') marker = item.attrs?.checked ? '- [x]' : '- [ ]';

      const [first, ...nested] = item.content ?? [];
      const lines = [`${indent}${marker} ${first ? blockText(first) : ''}`];
      nested.forEach((child) => {
        if (['bulletList', 'orderedList', 'taskList'].includes(child.type)) lines.push(renderList(child, depth + 1));
      });
      return lines.join('\n');
    })
    .join('\n');
}

function renderTable(node) {
  const rows = (node.content ?? []).map((row) =>
    (row.content ?? []).map((cell) => blockText(cell.content?.[0] ?? {}).replace(/\|/g, '\\|')),
  );
  if (!rows.length) return '';
  const divider = rows[0].map(() => '---');
  return [rows[0], divider, ...rows.slice(1)].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
}

function renderBlock(node) {
  switch (node.type) {
    case 'heading':
      return `${'#'.repeat(node.attrs?.level ?? 1)} ${blockText(node)}`;
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return renderList(node, 0);
    case 'blockquote':
      return (node.content ?? []).map((child) => `> ${renderBlock(child)}`).join('\n');
    case 'codeBlock':
      return `\`\`\`\n${blockText(node)}\n\`\`\``;
    case 'table':
      return renderTable(node);
    case 'horizontalRule':
      return '---';
    case 'image':
      return '';
    default:
      return blockText(node);
  }
}

export function docToMarkdown(doc) {
  return (doc.content ?? [])
    .map(renderBlock)
    .filter((block, index, all) => block !== '' || all[index - 1] !== '')
    .join('\n\n')
    .trim();
}

/** A file name that is safe on every system. */
export function safeFileName(title) {
  const cleaned = title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60);
  return cleaned || 'Note';
}

export function downloadText(fileName, text, mimeType = 'text/markdown') {
  const url = URL.createObjectURL(new Blob([text], { type: `${mimeType};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking straight away can cancel the download in some browsers
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
