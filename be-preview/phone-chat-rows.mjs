// Reuse formatter instances across transcript refreshes on the same page.
let formats;
export function resetChatFormats() {
  formats = undefined;
}
function chatFormats() {
  return (formats ??= {
    day: new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }),
    time: new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }),
  });
}
export function renderChatRows(
  c,
  m,
  {
    beChatTheme,
    socialVisibleHistory,
    beChatWindowStart,
    avatarMarkup,
    beStampAppearance,
    beCreativeChatGate,
    beCreativeAttachmentMarkup,
    beCallIcon,
    esc,
    chatMessageParts,
    chatStickerImage,
    chatGiftFor,
    beStampMarkup,
    chatGiftMarkup,
    chatQuoteLine,
    chatMessageAttributes,
    beTranslationMarkup,
    coupleCardMarkup,
    beChatRowMemo,
    beTranslationMemo,
    images,
  },
) {
  const mono = beChatTheme(c, m) === 'monochrome';
  const h = socialVisibleHistory(c, m),
    start = beChatWindowStart(h, c, m);
  const selfAvatar = avatarMarkup(m, 'avatar'),
    otherAvatar = avatarMarkup(c, 'avatar');
  const style = beStampAppearance(mono ? { enabled: false } : m.chatStampStyles?.[c.id]),
    styleFields = Object.values(style),
    today = new Date().toDateString(),
    formats = chatFormats();
  let lastDay = '',
    lastTime = 0;
  return [
    ...(start
      ? [
          '<div class="beChatEarlier"><button type="button" onclick="beLoadEarlierChat()">查看更早消息 · ' +
            start +
            ' 条</button></div>',
        ]
      : []),
    ...h.slice(start).map((x, offset) => {
      const hi = start + offset;
      if (x.creativeWorkId) {
        const w = (m.creativeWorks || []).find((w) => w.id === x.creativeWorkId && w.cid === c.id),
          gate = beCreativeChatGate(w, m.creativeWorks || []);
        return (
          '<div class="chatcluster other">' +
          otherAvatar +
          '<div class="chatstack"><button type="button" class="bubble beCreativeChatCard" aria-label="' +
          (gate.open ? '打开作品' : '查看状态') +
          '" onclick="bePlayCreativeMessage(' +
          hi +
          ')">' +
          beCreativeAttachmentMarkup(w, gate) +
          '</button></div></div>'
        );
      }
      if (x.callEvent)
        return (
          '<div class="chatcluster ' +
          (x.role === 'user' ? 'self' : 'other') +
          '">' +
          (x.role === 'user' ? selfAvatar : otherAvatar) +
          '<div class="chatstack"><button type="button" class="bubble beCallRecord" onclick="beOpenCallRecord(' +
          hi +
          ')">' +
          beCallIcon() +
          '<span>' +
          esc(x.callEvent.duration ? '通话时长 ' + x.callEvent.duration : x.callEvent.result) +
          '<small>' +
          esc(x.callEvent.direction === 'outgoing' ? '去电' : '来电') +
          ' · ' +
          esc(
            x.callEvent.summaryState === 'pending'
              ? '总结中…'
              : x.callEvent.summaryState === 'failed'
                ? '总结待重试'
                : '查看通话记录',
          ) +
          '</small></span></button></div></div>'
        );
      const parts = chatMessageParts(x);
      const couplePlaceholder = mono && x.coupleAction && !x.quote && !x.selfie && !x.sticker &&
        /^\[(?:发送|接受|拒绝|撤回)情侣空间邀请\]$/.test(String(x.content ?? '').trim());
      if (!parts.length && !(mono && x.coupleAction)) return '';
      const photo=x.selfie?.src && /^data:image\/(jpeg|png|webp);base64,/.test(x.selfie.src)
        ? '<div class="beChatPhoto" data-photo-message="'+esc(x.id)+'"><img alt="角色照片" src="'+esc(images.get(x.selfie.src))+'"><div class="beChatPhotoActions"><button type="button" onclick="event.stopPropagation();beChatPhotoAction(this,false)">保存到相册</button>'+'<button type="button" onclick="event.stopPropagation();beChatPhotoAction(this,true)">重新生成</button></div></div>'
        : '';
      const sticker = (x.role === 'user' || (x.role === 'assistant' && x.sticker?.kind === 'sticker')) && chatStickerImage(x.sticker, true),
        gift = chatGiftFor(x);
      const dt = new Date(x.time),
        ms = dt.getTime(),
        day =
          x.time && Number.isFinite(ms)
            ? dt.toDateString() === today
              ? '今天'
              : formats.day.format(dt)
            : '',
        stamp = day && (day !== lastDay || ms - lastTime > 30 * 60000);
      if (day) {
        lastDay = day;
        lastTime = ms;
      }
      const stampText = stamp ? day + ' ' + formats.time.format(dt) : '',
        stampImage = stamp && style.enabled && style.photo ? images.get(style.photo) : '',
        build = () =>
          (stamp ? beStampMarkup(stampText, style, stampImage) : '') +
          '<div class="chatcluster ' +
          (x.role === 'user' ? 'self' : 'other') +
          '">' +
          (x.role === 'user'
            ? selfAvatar
            : '<button type="button" class="chatvoice-trigger" aria-label="查看这轮心声" onclick="openChatVoice(' +
              hi +
              ',this)">' +
              otherAvatar +
              '</button>') +
          '<div class="chatstack' +
          (gift ? ' chatGiftStack' : '') +
          '">' +
          (x.role==='assistant'&&x.replyBrief
            ? '<details class="chatReplyBrief"><summary>接话简报</summary><small style="white-space:pre-line;overflow-wrap:anywhere">'+esc(x.replyBrief)+'</small></details>'
            : '') +
          (gift
            ? chatGiftMarkup(x, gift, hi)
            : couplePlaceholder ? '' : parts
                .map(
                  (v, bi) =>
                    (mono && x.quote && bi === 0
                      ? '<small class="beMonoQuote">↳ ' + esc(chatQuoteLine(x.quote)) + '</small>'
                      : '') +
                    '<div class="bubble' +
                    (sticker ? ' chatStickerBubble' : '') +
                    '" role="button"' +
                    chatMessageAttributes(hi, bi) +
                    ' onclick="chatMessageClick(event,' +
                    hi +
                    ',' +
                    bi +
                    ')">' +
                    (!mono && x.quote
                      ? '<small class="chatQuotedMessage">' + esc(chatQuoteLine(x.quote)) + '</small>'
                      : '') +
                    (bi===0 ? photo : '') + (sticker || '<span class="chatBubbleInk">' + esc(v) + '</span>') +
                    '</div>' +
                    (!sticker ? beTranslationMarkup(c, m, x, v, hi, bi) : ''),
                )
                .join('')) +
          (x.coupleAction ? coupleCardMarkup(x, hi, {c, m, mono, cardOnly: couplePlaceholder}) : '') +
          '</div></div>';
      if (gift || x.coupleAction) return build();
      return beChatRowMemo.render(
        x,
        [
          hi,
          mono,
          x.role,
          x.content,
          x.bubbleFormat,
          x.replyBrief,
          parts.length,
          x.quote?.speaker,
          x.quote?.text,
          x.role === 'assistant' ? beTranslationMemo(c, m, x, parts) : '',
          photo, sticker,
          selfAvatar,
          otherAvatar,
          stampText,
          stampImage,
          ...(stamp ? styleFields : []),
        ],
        build,
      );
    }),
  ];
}
