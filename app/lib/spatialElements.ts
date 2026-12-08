import { TimelineEvent } from '../hooks/useSystemOneSocket';

const generateId = () => Math.random().toString(36).substring(2, 11);

export const createBaseElement = (type: string, overrides: any = {}) => ({
  type,
  version: 1,
  versionNonce: Math.floor(Math.random() * 1000000),
  isDeleted: false,
  id: generateId(),
  fillStyle: 'solid',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 1,
  opacity: 100,
  angle: 0,
  x: 0,
  y: 0,
  strokeColor: '#1e293b',
  backgroundColor: '#f8fafc',
  width: 100,
  height: 100,
  seed: Math.floor(Math.random() * 100000),
  groupIds: [],
  frameId: null,
  roundness: { type: 3 },
  boundElements: null,
  updated: Date.now(),
  link: null,
  locked: false,
  ...(type === 'text' ? { lineHeight: 1.25, autoResize: true } : {}),
  ...overrides,
});

/**
 * Creates hand-drawn chronological calendar cards for the Excalidraw spatial timeline.
 */
export function createTimelineCardElements(events: TimelineEvent[]): any[] {
  const elements: any[] = [];

  events.forEach((evt) => {
    const groupId = `group_${evt.id}`;
    const isStaged = evt.status === 'staged';

    // 1. Outer Container Card
    const cardRect = createBaseElement('rectangle', {
      id: `card_${evt.id}`,
      x: evt.x,
      y: evt.y,
      width: evt.width || 310,
      height: evt.height || 165,
      strokeColor: isStaged ? '#10b981' : '#6366f1',
      backgroundColor: isStaged ? '#f0fdf4' : '#ffffff',
      strokeWidth: 2,
      roughness: 1,
      roundness: { type: 3 },
      groupIds: [groupId],
      customData: { type: 'calendar_card', eventId: evt.id, status: evt.status, pid: evt.pid },
    });

    // 2. Event Title & Subtitle Text
    const titleText = createBaseElement('text', {
      id: `text_title_${evt.id}`,
      x: evt.x + 18,
      y: evt.y + 16,
      width: (evt.width || 310) - 36,
      height: 48,
      text: `${evt.title}\n${evt.subtitle || ''}`,
      originalText: `${evt.title}\n${evt.subtitle || ''}`,
      fontSize: 16,
      fontFamily: 1,
      textAlign: 'left',
      verticalAlign: 'top',
      strokeColor: '#0f172a',
      backgroundColor: 'transparent',
      groupIds: [groupId],
    });

    // 3. Time Display Text
    const timeText = createBaseElement('text', {
      id: `text_time_${evt.id}`,
      x: evt.x + 18,
      y: evt.y + 72,
      width: (evt.width || 310) - 36,
      height: 24,
      text: `🕒 ${evt.start_time_display || 'Today'}`,
      originalText: `🕒 ${evt.start_time_display || 'Today'}`,
      fontSize: 13,
      fontFamily: 1,
      textAlign: 'left',
      strokeColor: '#475569',
      backgroundColor: 'transparent',
      groupIds: [groupId],
    });

    // 4. Status Badge Tag
    const badgeText = createBaseElement('text', {
      id: `badge_${evt.id}`,
      x: evt.x + 18,
      y: evt.y + 120,
      width: (evt.width || 310) - 36,
      height: 28,
      text: evt.badge || (isStaged ? '✓ Staged & Ready (PID: 104)' : '⏳ Scheduled'),
      originalText: evt.badge || (isStaged ? '✓ Staged & Ready (PID: 104)' : '⏳ Scheduled'),
      fontSize: 14,
      fontFamily: 1,
      textAlign: 'left',
      strokeColor: isStaged ? '#047857' : '#4338ca',
      backgroundColor: 'transparent',
      groupIds: [groupId],
    });

    elements.push(cardRect, titleText, timeText, badgeText);
  });

  return elements;
}

/**
 * Updates an existing calendar card's badge and color in the scene.
 */
export function updateCalendarCardInElements(
  elements: any[],
  eventId: string,
  badge: string,
  isStaged: boolean = true
): any[] {
  return elements.map((el) => {
    if (el.id === `card_${eventId}` || el.customData?.eventId === eventId) {
      return {
        ...el,
        strokeColor: isStaged ? '#10b981' : '#6366f1',
        backgroundColor: isStaged ? '#f0fdf4' : '#ffffff',
        version: el.version + 1,
        versionNonce: Math.floor(Math.random() * 1000000),
      };
    }
    if (el.id === `badge_${eventId}`) {
      return {
        ...el,
        text: badge,
        originalText: badge,
        strokeColor: isStaged ? '#047857' : '#4338ca',
        version: el.version + 1,
        versionNonce: Math.floor(Math.random() * 1000000),
      };
    }
    return el;
  });
}

/**
 * Computes non-clipping dimensions for a C code card based on line count and line length.
 */
export function normalizeCCode(code: string): string {
  return (code || '').replace(/\r\n/g, '\n').replace(/\t/g, '    ');
}

export function getCCodeCardDimensions(code: string) {
  const normalized = normalizeCCode(code);
  const lines = normalized.split('\n');
  const maxCols = Math.max(...lines.map((l) => l.length), 42);
  const codeWidth = Math.max(540, Math.min(980, Math.ceil(maxCols * 9.8) + 48));
  const charsPerVisualLine = Math.max(40, Math.floor((codeWidth - 20) / 9.5));
  const totalVisualLines = lines.reduce(
    (acc, line) => acc + Math.max(1, Math.ceil(line.length / charsPerVisualLine)),
    0
  );
  const codeHeight = Math.max(165, totalVisualLines * 24 + 34);
  const cardWidth = codeWidth + 36;
  const cardHeight = codeHeight + 70;
  return { codeWidth, codeHeight, cardWidth, cardHeight, normalized };
}

/**
 * Creates an interactive C Code snippet card with initial defects.
 */
export function createCCodeCardElements(
  x: number = 60,
  y: number = 475,
  code: string,
  cardId: string = 'card_c_1',
  defectTag: string = '⚠️ Defect: missing_include / missing_semicolon',
  filename: string = 'buffer_alloc.c',
  isVerified: boolean = false
): any[] {
  const groupId = `group_${cardId}`;
  const { codeWidth, codeHeight, cardWidth, cardHeight, normalized } = getCCodeCardDimensions(code);

  const cardRect = createBaseElement('rectangle', {
    id: cardId,
    x,
    y,
    width: cardWidth,
    height: cardHeight,
    strokeColor: isVerified ? '#10b981' : '#f59e0b',
    backgroundColor: isVerified ? '#f0fdf4' : '#fffbeb',
    strokeWidth: 2,
    roughness: 1,
    roundness: { type: 3 },
    groupIds: [groupId],
    customData: {
      type: 'c_code_card',
      cardId,
      filename,
      code: normalized,
      hasDefect: !isVerified,
      tag: defectTag,
    },
  });

  const headerText = createBaseElement('text', {
    id: `header_${cardId}`,
    x: x + 16,
    y: y + 14,
    width: codeWidth,
    height: 24,
    text: `🖥️ C Code Card: ${filename} [${defectTag}]`,
    originalText: `🖥️ C Code Card: ${filename} [${defectTag}]`,
    fontSize: 13,
    fontFamily: 3,
    textAlign: 'left',
    verticalAlign: 'top',
    strokeColor: isVerified ? '#047857' : '#b45309',
    backgroundColor: 'transparent',
    groupIds: [groupId],
  });

  const codeText = createBaseElement('text', {
    id: `code_${cardId}`,
    x: x + 16,
    y: y + 48,
    width: codeWidth,
    height: codeHeight,
    text: normalized,
    originalText: normalized,
    fontSize: 14,
    fontFamily: 3,
    lineHeight: 1.35,
    textAlign: 'left',
    verticalAlign: 'top',
    strokeColor: '#1e293b',
    backgroundColor: 'transparent',
    groupIds: [groupId],
  });

  return [cardRect, headerText, codeText];
}

/**
 * Updates a C code card with repaired code and verified green styling, resizing cleanly to avoid text clipping.
 */
export function updateCCodeCardInElements(
  elements: any[],
  cardId: string,
  repairedCode: string,
  badge: string = '✓ Verified',
  isVerified: boolean = true
): any[] {
  const { codeWidth, codeHeight, cardWidth, cardHeight, normalized } = getCCodeCardDimensions(repairedCode);
  const existingCard = elements.find((el) => el.id === cardId || el.customData?.cardId === cardId);
  const filename = existingCard?.customData?.filename || 'buffer_alloc.c';

  return elements.map((el) => {
    if (el.id === cardId || el.customData?.cardId === cardId) {
      return {
        ...el,
        width: cardWidth,
        height: cardHeight,
        strokeColor: isVerified ? '#10b981' : '#f59e0b',
        backgroundColor: isVerified ? '#f0fdf4' : '#fffbeb',
        customData: {
          ...el.customData,
          filename,
          code: normalized,
          hasDefect: !isVerified,
          tag: badge,
        },
        version: el.version + 1,
        versionNonce: Math.floor(Math.random() * 1000000),
      };
    }
    if (el.id === `header_${cardId}`) {
      return {
        ...el,
        width: codeWidth,
        text: `🖥️ C Code Card: ${filename} [${badge}]`,
        originalText: `🖥️ C Code Card: ${filename} [${badge}]`,
        textAlign: 'left',
        verticalAlign: 'top',
        strokeColor: isVerified ? '#047857' : '#b45309',
        version: el.version + 1,
        versionNonce: Math.floor(Math.random() * 1000000),
      };
    }
    if (el.id === `code_${cardId}`) {
      return {
        ...el,
        width: codeWidth,
        height: codeHeight,
        text: normalized,
        originalText: normalized,
        lineHeight: 1.35,
        textAlign: 'left',
        verticalAlign: 'top',
        strokeColor: '#0f172a',
        version: el.version + 1,
        versionNonce: Math.floor(Math.random() * 1000000),
      };
    }
    return el;
  });
}

/**
 * Converts backend geometric shape specs into native Excalidraw elements.
 */
export function createNativeShapeElements(
  shapes: Array<any>,
  offsetX: number = 560,
  offsetY: number = 745
): any[] {
  const groupId = `group_shape_${generateId()}`;
  return shapes.map((s) => {
    const type = s.type || 'rectangle';
    const x = offsetX + (s.x || 0);
    const y = offsetY + (s.y || 0);

    if (type === 'text') {
      const text = s.text || 'Label';
      const fontSize = s.fontSize || 16;
      return createBaseElement('text', {
        x,
        y,
        width: Math.max(80, text.length * fontSize * 0.6),
        height: fontSize * 1.4,
        text,
        originalText: text,
        fontSize,
        fontFamily: 1,
        textAlign: 'left',
        verticalAlign: 'top',
        strokeColor: s.strokeColor || '#0f172a',
        backgroundColor: 'transparent',
        roundness: null,
        groupIds: [groupId],
      });
    }

    if (type === 'line' || type === 'arrow') {
      const pts = Array.isArray(s.points) && s.points.length >= 2
        ? s.points
        : [[0, 0], [s.width || 100, s.height || 0]];
      return createBaseElement(type, {
        x,
        y,
        width: Math.abs(s.width || 100),
        height: Math.abs(s.height || 0),
        points: pts,
        strokeColor: s.strokeColor || '#0f172a',
        backgroundColor: s.backgroundColor || 'transparent',
        roundness: { type: 2 },
        endArrowhead: type === 'arrow' ? 'arrow' : null,
        startArrowhead: null,
        groupIds: [groupId],
      });
    }

    return createBaseElement(type, {
      x,
      y,
      width: s.width || 150,
      height: s.height || 150,
      strokeColor: s.strokeColor || '#4f46e5',
      backgroundColor: s.backgroundColor || '#eef2ff',
      roundness: type === 'ellipse' ? { type: 2 } : { type: 3 },
      groupIds: [groupId],
    });
  });
}

