import {decodeReadingText, readingOffset, readingSections} from './reading-text.mjs?v=1';

const wallpaperPattern = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const themes = [['black', '纯黑'], ['white', '纯白']];
const textFileLimit = 3_000_000;

function element(tag, className, text) {
 const node = document.createElement(tag);
 if (className) node.className = className;
 if (text !== undefined) node.textContent = text;
 return node;
}

function button(text, action, className) {
 const node = element('button', className, text);
 node.type = 'button';
 node.onclick = action;
 return node;
}

function filePicker(text, accept, action, multiple = false) {
 const label = element('label', 'beReadFile', text);
 const input = element('input');
 input.type = 'file';
 input.setAttribute('aria-label', text);
 input.accept = accept;
 input.multiple = multiple;
 input.onchange = () => {
  const files = [...input.files];
  input.value = '';
  if (files.length) action(files);
 };
 label.append(input);
 return label;
}

function progress(book, offset = readingOffset(book)) {
 if (Number.isFinite(book.finishedOffset) && offset === book.finishedOffset) return 100;
 return Math.min(99, Math.floor(offset / Math.max(1, book.content.length) * 100));
}

function range(label, value, min, max, step, preview, commit) {
 const wrapper = element('label', '', label + ' ');
 const output = element('output');
 const input = element('input');
 Object.assign(input, {type: 'range', min, max, step, value});
 output.textContent = input.value;
 input.oninput = () => {
  output.textContent = input.value;
  preview(Number(input.value));
 };
 input.onchange = () => commit(Number(input.value));
 wrapper.append(output, input);
 return wrapper;
}

export function createReadingApp({shell, read, save, createId, close, defaultTone = () => 'black', onTheme = () => {}}) {
 let bookId = null, sections = [], sectionIndex = 0;
 let page, panel, body, footer, status, bookmarkButton;
 let positionTimer, lastPosition = null, pending = Promise.resolve(), active = false;
 let immersive = false, returnFocus, shelfScroll = 0, importBusy = false, restoreFrame = 0;
 let notice = '';
 const state = () => read() || {books: [], settings: {}};
 const book = () => state().books.find(item => item.id === bookId);

 function report(message) {
  notice = message;
  if (active && status) status.textContent = message;
 }

 function update(change) {
  const job = pending.then(async () => {
   const before = state();
   const after = change(before);
   if (after !== before) await save(after);
  });
  pending = job.catch(() => {});
  return job;
 }

 function changeBook(id, change) {
  return update(before => {
   if (!before.books.some(item => item.id === id)) return before;
   return {...before, books: before.books.map(item => item.id === id ? change(item) : item)};
  });
 }

 function offsetAtTop() {
  if (!body?.isConnected) return lastPosition?.offset ?? readingOffset(book());
  const blocks = body.querySelectorAll('[data-start]');
  const top = body.getBoundingClientRect().top;
  for (const block of blocks) {
   const rect = block.getBoundingClientRect();
   if (rect.bottom <= top) continue;
   const within = Math.max(0, (top - rect.top) / Math.max(1, rect.height));
   return Number(block.dataset.start) + Math.floor(within * block.textContent.length);
  }
  return sections[sectionIndex].start;
 }

 function scrollToOffset(offset) {
  const blocks = body.querySelectorAll('[data-start]');
  const block = [...blocks].findLast(item => Number(item.dataset.start) <= offset);
  if (!block) return;
  const fraction = (offset - Number(block.dataset.start)) / Math.max(1, block.textContent.length);
  const rect = block.getBoundingClientRect();
  body.scrollTop += rect.top - body.getBoundingClientRect().top + rect.height * fraction;
 }

 function flushPosition() {
  clearTimeout(positionTimer);
  if (!lastPosition) return pending;
  const {id, offset, complete} = lastPosition;
  lastPosition = null;
  return changeBook(id, item => {
   const next = {...item, offset, lastReadAt: Date.now()};
   if (complete) next.finishedOffset = offset;
   else delete next.finishedOffset;
   return next;
  }).catch(error => {
   if (bookId === id && !lastPosition) lastPosition = {id, offset, complete};
   report(error.message);
  });
 }

 function trackPosition(offset, complete = false) {
  const current = book();
  if (!current) return;
  lastPosition = {id: current.id, offset: readingOffset(current, offset), complete};
  footer.querySelector('span').textContent = (sectionIndex + 1) + ' / ' + sections.length + ' · ' + (complete ? 100 : progress({...current, finishedOffset: undefined}, offset)) + '%';
  clearTimeout(positionTimer);
  positionTimer = setTimeout(flushPosition, 350);
 }

 function updateSavedPosition() {
  const atEnd = sectionIndex === sections.length - 1 && body.scrollHeight - body.clientHeight - body.scrollTop < 3;
  trackPosition(offsetAtTop(), atEnd && body.scrollTop > 0);
 }

 function closePanel() {
  panel.hidden = true;
  returnFocus?.focus({preventScroll: true});
  returnFocus = null;
 }

 function showPanel(title, trigger, items) {
  if (!panel.hidden && returnFocus === trigger) {
   closePanel();
   return;
  }
  returnFocus = trigger;
  const bar = element('div', 'beReadTop');
  const heading = element('h2', '', title);
  heading.id = 'beReadPanelHeading';
  const closeButton = button('关闭', closePanel);
  bar.append(heading, closeButton);
  panel.setAttribute('aria-labelledby', heading.id);
  panel.replaceChildren(bar, ...items);
  panel.hidden = false;
  panel.scrollTop = 0;
  closeButton.focus({preventScroll: true});
 }

 function settingsToPage(settings) {
  const theme = settings.theme === 'white' || settings.theme === 'paper' || (!settings.theme && settings.light) ? 'white' : ['black','night'].includes(settings.theme) ? 'black' : defaultTone();
  onTheme(theme);
  page.dataset.theme = theme;
  page.style.setProperty('--read-font', (Number(settings.font) || 18) + 'px');
  page.style.setProperty('--read-line', Number(settings.line) || 1.9);
  const background = page.querySelector('.beReadBackdrop');
  background.hidden = !wallpaperPattern.test(settings.wallpaper || '');
  background.style.setProperty('--read-image', background.hidden ? 'none' : 'url("' + settings.wallpaper + '")');
 }

 async function setting(key, value) {
  try {
   await update(before => ({...before, settings: {...before.settings, [key]: value}}));
   if (active) settingsToPage(state().settings || {});
  } catch (error) {
   report(error.message);
   if (active) settingsToPage(state().settings || {});
  }
 }

 function appearance(trigger) {
  const settings = state().settings || {};
  const select = element('select');
  for (const [value, label] of themes) {
   const option = element('option', '', label);
   option.value = value;
   select.append(option);
  }
  select.value = page.dataset.theme;
  select.onchange = () => setting('theme', select.value);
  const themeLabel = element('label', '', '配色');
  themeLabel.append(select);
  const pick = filePicker('更换壁纸', 'image/png,image/jpeg,image/webp', ([file]) => {
   if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 2_000_000) {
    report('请选择 2 MB 以内的 PNG、JPEG 或 WebP 图片');
    return;
   }
   const reader = new FileReader();
   reader.onload = () => setting('wallpaper', reader.result);
   reader.onerror = () => report('壁纸读取失败');
   reader.readAsDataURL(file);
  });
  const actions = element('div', 'beReadActions');
  actions.append(pick, button('恢复背景', () => setting('wallpaper', '')));
  const items = [themeLabel, actions];
  if (bookId) {
   const adjust = (key, value) => {
    const anchor = offsetAtTop();
    settingsToPage({...state().settings, [key]: value});
    body.scrollTop = 0;
    scrollToOffset(anchor);
   };
   items.unshift(
    range('字号', settings.font || 18, 14, 30, 1, value => adjust('font', value), value => setting('font', value)),
    range('行距', settings.line || 1.9, 1.4, 2.6, .1, value => adjust('line', value), value => setting('line', value)),
    button(immersive ? '退出沉浸阅读' : '沉浸阅读', () => {
     closePanel();
     setImmersive(!immersive);
    })
   );
  }
  showPanel('阅读外观', trigger, items);
 }

 function setImmersive(value) {
  const anchor = offsetAtTop();
  immersive = value;
  page.toggleAttribute('data-immersive', immersive);
  body.scrollTop = 0;
  scrollToOffset(anchor);
  if (value) body.focus({preventScroll: true});
 }

 async function importBooks(files) {
  if (importBusy) return;
  importBusy = true;
  report('正在导入…');
  const books = [], errors = [];
  try {
   for (const file of files) {
    try {
     if (!/\.txt$/i.test(file.name)) throw Error('请选择 TXT 文件');
     if (file.size > textFileLimit) throw Error('超过 3 MB');
     let content;
     try {
      content = decodeReadingText(await file.arrayBuffer());
     } catch {
      throw Error('无法读取，请将文件另存为 UTF-8');
     }
     if (!content.trim()) throw Error('文件为空');
     if (content.includes('\0')) throw Error('无法识别文本编码，请另存为 UTF-8');
     books.push({id: createId(), title: file.name.replace(/\.txt$/i, '') || '未命名', content: content.replace(/\r\n?/g, '\n'), offset: 0});
    } catch (error) {
     errors.push(file.name + '：' + error.message);
    }
   }
   if (books.length) await update(before => ({...before, books: [...before.books, ...books]}));
   report([books.length ? '已导入 ' + books.length + ' 本书' : '', ...errors].filter(Boolean).join(' · '));
   if (active && !bookId) {
    if (books.length === 1 && !errors.length) openBook(books[0].id);
    else render();
   }
  } catch (error) {
   report('导入失败：' + error.message);
  } finally {
   importBusy = false;
  }
 }

 function openBook(id, offset) {
  const selected = state().books.find(item => item.id === id);
  if (!selected) return;
  shelfScroll = page.querySelector('.beReadLibrary')?.scrollTop || 0;
  bookId = id;
  sections = readingSections(selected.content);
  immersive = false;
  notice = '';
  render(readingOffset(selected, offset));
  void changeBook(id, item => ({...item, lastReadAt: Date.now()})).catch(error => report(error.message));
 }

 function goTo(offset) {
  const current = book();
  if (!current) return;
  closePanel();
  showSection(readingOffset(current, offset));
  trackPosition(offset);
  void flushPosition();
 }

 function showBookmarks(trigger) {
  const current = book();
  const entries = current.bookmarks || [];
  const items = [button('添加当前位置', async () => {
   const offset = readingOffset(current, offsetAtTop());
   const title = sections[sectionIndex].title;
   const id = current.id;
   try {
    await changeBook(id, item => (item.bookmarks || []).some(mark => mark.offset === offset) ? item :
     {...item, bookmarks: [...(item.bookmarks || []), {offset, title}].sort((a, b) => a.offset - b.offset)});
    if (active && bookId === id && returnFocus === trigger) {
     panel.hidden = true;
     showBookmarks(trigger);
    }
   } catch (error) {
    report(error.message);
   }
  })];
  for (const mark of entries) {
   const row = element('div', 'beReadActions');
   row.append(button(mark.title + ' · ' + progress(current, mark.offset) + '%', () => goTo(mark.offset)),
    button('移除', async () => {
     try {
      await changeBook(current.id, item => ({...item, bookmarks: (item.bookmarks || []).filter(entry => entry.offset !== mark.offset)}));
      if (active && bookId === current.id && returnFocus === trigger) {
       panel.hidden = true;
       showBookmarks(trigger);
      }
     } catch (error) {
      report(error.message);
     }
    }));
   items.push(row);
  }
  showPanel('书签', trigger, items);
 }

 function showSection(offset) {
  const current = book();
  sectionIndex = Math.max(0, sections.findLastIndex(section => section.start <= offset));
  const section = sections[sectionIndex];
  const article = element('article', 'beReadText');
  const content = current.content.slice(section.start, section.end);
  let start = section.start;
  for (const chunk of content.match(/[^\n]+\n*|\n+/g) || []) {
   const block = element('div', '', chunk);
   block.dataset.start = start;
   article.append(block);
   start += chunk.length;
  }
  const previous = button('‹ 上一节', () => goTo(sections[sectionIndex - 1].start));
  previous.disabled = sectionIndex === 0;
  const next = sectionIndex === sections.length - 1
   ? button('读完了', () => {
    trackPosition(Math.max(0, current.content.length - 1), true);
    void flushPosition();
   })
   : button('下一节 ›', () => goTo(sections[sectionIndex + 1].start));
  footer.replaceChildren(previous, element('span', '', (sectionIndex + 1) + ' / ' + sections.length + ' · ' + progress(current, offset) + '%'), next);
  body.onscroll = null;
  body.replaceChildren(article);
  body.scrollTop = 0;
  scrollToOffset(offset);
  cancelAnimationFrame(restoreFrame);
  const target = body;
  restoreFrame = requestAnimationFrame(() => {
   requestAnimationFrame(() => {
    if (target.isConnected && body === target) target.onscroll = updateSavedPosition;
   });
  });
 }

 function shelf(top) {
  const appearanceButton = button('外观', () => appearance(appearanceButton));
  top.append(button('‹ 桌面', () => { unmount(); close(); }), appearanceButton);
  const library = element('div', 'beReadLibrary');
  const actions = element('div', 'beReadActions');
  actions.append(filePicker('＋ 导入书籍', '.txt,text/plain', importBooks, true));
  library.append(element('h1', '', '私人书房'), actions, element('p', 'beReadMuted', '支持 TXT，可一次选择多本'));
  const books = state().books;
  if (!books.length) {
   const empty = element('div', 'beReadEmpty');
   empty.append(element('h2', '', '书架还是空的'), element('p', 'beReadMuted', '从「文件」里选一本书，读到哪里会自动保存。'));
   library.append(empty);
  } else {
   const recent = [...books].filter(item => item.lastReadAt || readingOffset(item) > 0)
    .sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0))[0];
   if (recent) {
    const resume = button('', () => openBook(recent.id), 'beReadContinue');
    resume.append(element('strong', '', recent.title), element('span', 'beReadMuted', '已读 ' + progress(recent) + '%'));
    library.append(element('h2', '', '继续阅读'), resume);
   }
   const grid = element('div', 'beReadGrid');
   for (const item of books) {
    const tile = element('div');
    const cover = button('', () => openBook(item.id), 'beReadCover');
    cover.append(element('strong', '', item.title), element('span', 'beReadMuted', progress(item) + '%'));
    const manage = button('管理', () => {
     const remove = button('移除这本书', async () => {
      if (!confirm('从书架移除《' + item.title + '》？')) return;
      try {
       await update(before => ({...before, books: before.books.filter(entry => entry.id !== item.id)}));
       if (active && !bookId) {
        shelfScroll = library.scrollTop;
        render();
       }
      } catch (error) {
       report(error.message);
      }
     });
     showPanel(item.title, manage, [remove]);
    });
    manage.setAttribute('aria-label', '管理《' + item.title + '》');
    tile.append(cover, manage);
    grid.append(tile);
   }
   library.append(element('h2', '', '书架'), grid);
  }
  page.append(library);
  library.scrollTop = shelfScroll;
 }

 function render(offset) {
  const current = book();
  active = true;
  returnFocus = null;
  page = element('section', 'beReadPage');
  const backdrop = element('div', 'beReadBackdrop');
  const top = element('header', 'beReadTop');
  status = element('div', 'beReadStatus', notice);
  status.setAttribute('role', 'status');
  panel = element('aside', 'beReadPanel');
  panel.hidden = true;
  panel.onkeydown = event => { if (event.key === 'Escape') closePanel(); };
  page.append(backdrop, top);
  shell.replaceChildren(page);
  shell.scrollTop = 0;
  settingsToPage(state().settings || {});
  if (current) {
   const back = button('‹ 书架', async () => {
    const id = bookId;
    back.disabled = true;
    await flushPosition();
    if (!active || bookId !== id) return;
    if (lastPosition?.id === id) {
     back.disabled = false;
     return;
    }
    bookId = null;
    notice = '';
    immersive = false;
    render();
   });
   const contents = button('目录', () => showPanel('目录', contents, sections.map((section, index) => {
    const jump = button(section.title, () => goTo(section.start), 'beReadJump');
    if (index === sectionIndex) jump.setAttribute('aria-current', 'true');
    return jump;
   })));
   bookmarkButton = button('书签', () => showBookmarks(bookmarkButton));
   const appearanceButton = button('外观', () => appearance(appearanceButton));
   top.append(back, element('strong', '', current.title), contents, bookmarkButton, appearanceButton);
   body = element('div', 'beReadBody');
   body.tabIndex = 0;
   body.setAttribute('aria-label', '书籍正文');
   body.onclick = event => {
    if (immersive && !window.getSelection()?.toString() && event.detail === 1) setImmersive(false);
   };
   body.onkeydown = event => {
    if (immersive && event.key === 'Escape') setImmersive(false);
   };
   footer = element('footer', 'beReadFooter');
   page.append(body, footer);
   showSection(offset ?? readingOffset(current));
  } else {
   body = null;
   shelf(top);
  }
  page.append(status, panel);
 }

 function unmount() {
  if (!active) return;
  active = false;
  void flushPosition();
  bookId = null;
  notice = '';
  immersive = false;
  cancelAnimationFrame(restoreFrame);
  window.removeEventListener('pagehide', flushPosition);
  document.removeEventListener('visibilitychange', saveIfHidden);
  // Detached reading DOM and section strings must not stay rooted by this app.
  page=panel=body=footer=status=bookmarkButton=returnFocus=null;sections=[];sectionIndex=0;
 }

 function saveIfHidden() {
  if (document.visibilityState === 'hidden') void flushPosition();
 }

 return {
  mount() {
   if (active && page?.isConnected) return;
   render();
   window.addEventListener('pagehide', flushPosition);
   document.addEventListener('visibilitychange', saveIfHidden);
  },
  unmount
 };
}
