const heading = /^[\t \u3000]*(?:(?:第[0-9０-９零〇一二三四五六七八九十百千万两壹贰叁肆伍陆柒捌玖拾佰仟]+[章节卷回部集]|Chapter\s+(?:\d+|[IVXLCDM]+)\b|序章|楔子|前言|引言|尾声|后记|番外)(?:[^\n]{0,64}))[\t \u3000]*$/gim;

export function decodeReadingText(buffer) {
 const bytes = new Uint8Array(buffer);
 if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
 if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
 try {
  return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
 } catch {
  return new TextDecoder('gb18030', {fatal: true}).decode(bytes);
 }
}

export function readingSections(text) {
 const headings = [...text.matchAll(heading)];
 const starts = headings.map(match => ({start: match.index, title: match[0].trim()}));
 if (starts[0]?.start !== 0) starts.unshift({start: 0, title: starts.length ? '正文开头' : '正文'});
 const sections = [];
 for (const [index, start] of starts.entries()) {
  const end = starts[index + 1]?.start ?? text.length;
  let offset = start.start, part = 1;
  while (offset < end) {
   let next = Math.min(offset + 10000, end);
   if (next < end) {
    const newline = text.lastIndexOf('\n', next - 1);
    if (newline > offset + 6000) next = newline + 1;
    if (/[\uDC00-\uDFFF]/.test(text[next])) next--;
   }
   sections.push({start: offset, end: next, title: part === 1 ? start.title : start.title + '（续 ' + part + '）'});
   offset = next;
   part++;
  }
 }
 return sections.length ? sections : [{start: 0, end: 0, title: '正文'}];
}

export function readingOffset(book, offset = book.offset) {
 const value = Number.isFinite(offset) ? offset : (Number(book.page) || 0) * 1200;
 return Math.min(Math.max(0, book.content.length - 1), Math.max(0, Math.floor(value)));
}
