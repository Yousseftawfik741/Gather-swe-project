const WIDTH = 1100;
const MARGIN = 56;
const CONTENT_WIDTH = WIDTH - MARGIN * 2;

const COLORS = {
  background: '#f8f6f1',
  white: '#ffffff',
  green: '#284b3b',
  dark: '#293e32',
  muted: '#56665a',
  border: '#dce3da',
  sage: '#eaf0e8',
  gold: '#f8f1e0',
  goldText: '#88692a'
};

function writeText(context, value, x, y, font, color, align = 'left') {
  context.font = font;
  context.fillStyle = color;
  context.textAlign = align;
  context.textBaseline = 'top';
  context.fillText(String(value), x, y);
}

function drawBox(context, x, y, width, height, fill, border) {
  context.fillStyle = fill;
  context.fillRect(x, y, width, height);

  if (border) {
    context.strokeStyle = border;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, height);
  }
}

function wrapText(context, value, maxWidth, font) {
  context.font = font;

  const words = String(value)
    .split(/\s+/)
    .filter(Boolean);

  const lines = [];
  let line = '';

  for (const word of words) {
    const combined = line
      ? `${line} ${word}`
      : word;

    if (context.measureText(combined).width <= maxWidth) {
      line = combined;
      continue;
    }

    if (line) {
      lines.push(line);
    }

    line = '';

    for (const character of Array.from(word)) {
      const fragment = line + character;

      if (
        line &&
        context.measureText(fragment).width > maxWidth
      ) {
        lines.push(line);
        line = character;
      } else {
        line = fragment;
      }
    }
  }

  if (line || !lines.length) {
    lines.push(line);
  }

  return lines;
}

function writeLines(
  context,
  lines,
  x,
  y,
  lineHeight,
  font,
  color
) {
  lines.forEach((line, index) => {
    writeText(
      context,
      line,
      x,
      y + index * lineHeight,
      font,
      color
    );
  });
}

function createLayout(context, data) {
  const titleFont = '40px Georgia, serif';
  const recipientFont = '21px Arial, sans-serif';
  const nameFont = '600 21px Arial, sans-serif';
  const guestFont = '18px Arial, sans-serif';

  const titleLines = wrapText(
    context,
    data.eventTitle,
    CONTENT_WIDTH,
    titleFont
  );

  const recipientText = data.recipientName
    ? `${data.recipient} — ${data.recipientName}`
    : data.recipient;

  const recipientLines = wrapText(
    context,
    `Prepared for: ${recipientText}`,
    CONTENT_WIDTH,
    recipientFont
  );

  const headerHeight =
    164 +
    titleLines.length * 48 +
    recipientLines.length * 30;

  const statsY = headerHeight + 32;
  const tablesTitleY = statsY + 150;
  const tableHeaderY = tablesTitleY + 48;

  let currentY = tableHeaderY + 58;

  const rows = data.tables.map((table) => {
    const nameLines = wrapText(
      context,
      table.name,
      444,
      nameFont
    );

    const guestLines = data.showNames
      ? wrapText(
          context,
          `Assigned guests: ${
            table.guestNames.join(', ') || 'None'
          }`,
          CONTENT_WIDTH - 48,
          guestFont
        )
      : [];

    const nameHeight = Math.max(
      64,
      nameLines.length * 28 + 32
    );

    const guestHeight = guestLines.length
      ? guestLines.length * 25 + 26
      : 0;

    const height = nameHeight + guestHeight;

    const row = {
      ...table,
      nameLines,
      guestLines,
      nameHeight,
      height,
      y: currentY
    };

    currentY += height;

    return row;
  });

  return {
    titleLines,
    recipientLines,
    headerHeight,
    statsY,
    tablesTitleY,
    tableHeaderY,
    rows,
    footerY: currentY + 40,
    height: currentY + 130
  };
}

function drawHeader(context, layout) {
  drawBox(
    context,
    0,
    0,
    WIDTH,
    layout.headerHeight,
    COLORS.green
  );

  writeText(
    context,
    'Gather.',
    MARGIN,
    38,
    'bold 37px Georgia, serif',
    COLORS.white
  );

  writeText(
    context,
    'SEATING PLAN',
    MARGIN,
    108,
    '600 17px Arial, sans-serif',
    '#ccdcd0'
  );

  writeLines(
    context,
    layout.titleLines,
    MARGIN,
    142,
    48,
    '40px Georgia, serif',
    COLORS.white
  );

  writeLines(
    context,
    layout.recipientLines,
    MARGIN,
    150 + layout.titleLines.length * 48,
    30,
    '21px Arial, sans-serif',
    '#e0ebe1'
  );
}

function drawStatistics(context, data, layout) {
  const statistics = [
    {
      label: 'Total tables',
      value: data.tableCount,
      background: COLORS.sage
    },
    {
      label: 'Total seats',
      value: data.totalCapacity,
      background: COLORS.white
    },
    {
      label: 'Seated guests',
      value: data.assignedGuests,
      background: COLORS.gold
    },
    {
      label: 'Unassigned',
      value: data.unassignedGuests,
      background: COLORS.white
    },
    {
      label: 'Available seats',
      value: data.availableSeats,
      background: COLORS.sage
    }
  ];

  const gap = 12;
  const cardWidth = (CONTENT_WIDTH - gap * 4) / 5;

  statistics.forEach((item, index) => {
    const x = MARGIN + index * (cardWidth + gap);

    drawBox(
      context,
      x,
      layout.statsY,
      cardWidth,
      112,
      item.background,
      COLORS.border
    );

    writeText(
      context,
      item.label,
      x + cardWidth / 2,
      layout.statsY + 20,
      '600 16px Arial, sans-serif',
      COLORS.muted,
      'center'
    );

    writeText(
      context,
      item.value,
      x + cardWidth / 2,
      layout.statsY + 49,
      '36px Georgia, serif',
      item.background === COLORS.gold
        ? COLORS.goldText
        : COLORS.green,
      'center'
    );
  });
}

function drawTableHeader(context, layout) {
  writeText(
    context,
    'Table arrangements',
    MARGIN,
    layout.tablesTitleY,
    '28px Georgia, serif',
    COLORS.green
  );

  drawBox(
    context,
    MARGIN,
    layout.tableHeaderY,
    CONTENT_WIDTH,
    58,
    COLORS.green
  );

  const columns = [
    { label: 'Table', x: 80, align: 'left' },
    { label: 'Capacity', x: 629, align: 'center' },
    { label: 'Assigned', x: 795, align: 'center' },
    { label: 'Available', x: 961, align: 'center' }
  ];

  columns.forEach((column) => {
    writeText(
      context,
      column.label,
      column.x,
      layout.tableHeaderY + 19,
      '600 18px Arial, sans-serif',
      COLORS.white,
      column.align
    );
  });
}

function drawTableRows(context, layout) {
  layout.rows.forEach((row, index) => {
    drawBox(
      context,
      MARGIN,
      row.y,
      CONTENT_WIDTH,
      row.height,
      index % 2 === 0 ? COLORS.white : '#f4f7f3',
      COLORS.border
    );

    writeLines(
      context,
      row.nameLines,
      MARGIN + 24,
      row.y + 18,
      28,
      '600 21px Arial, sans-serif',
      COLORS.dark
    );

    const numberY = row.y + 20;

    const values = [
      { value: row.capacity, x: 629 },
      { value: row.assigned, x: 795 },
      { value: row.available, x: 961 }
    ];

    values.forEach((item) => {
      writeText(
        context,
        item.value,
        item.x,
        numberY,
        '20px Arial, sans-serif',
        COLORS.dark,
        'center'
      );
    });

    if (row.guestLines.length) {
      writeLines(
        context,
        row.guestLines,
        MARGIN + 24,
        row.y + row.nameHeight + 8,
        25,
        '18px Arial, sans-serif',
        COLORS.muted
      );
    }
  });
}

function drawFooter(context, layout) {
  drawBox(
    context,
    MARGIN,
    layout.footerY,
    CONTENT_WIDTH,
    1,
    COLORS.border
  );

  writeText(
    context,
    'Gather.',
    MARGIN,
    layout.footerY + 20,
    'bold 23px Georgia, serif',
    COLORS.green
  );

  writeText(
    context,
    'Prepared for event coordination',
    WIDTH - MARGIN,
    layout.footerY + 24,
    '15px Arial, sans-serif',
    COLORS.muted,
    'right'
  );
}

export function createSeatingPlanImage(data) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    return Promise.reject(
      new Error('Image generation is unavailable.')
    );
  }

  const layout = createLayout(context, data);

  const scale = Math.min(
    2,
    16000 / layout.height,
    Math.sqrt(16000000 / (WIDTH * layout.height))
  );

  if (scale < 1) {
    return Promise.reject(
      new RangeError(
        'The seating plan is too large for a single image.'
      )
    );
  }

  canvas.width = Math.ceil(WIDTH * scale);
  canvas.height = Math.ceil(layout.height * scale);

  context.scale(scale, scale);

  drawBox(
    context,
    0,
    0,
    WIDTH,
    layout.height,
    COLORS.background
  );

  drawHeader(context, layout);
  drawStatistics(context, data, layout);
  drawTableHeader(context, layout);
  drawTableRows(context, layout);
  drawFooter(context, layout);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(
          new Error('Unable to generate the seating image.')
        );
      }
    }, 'image/png');
  });
}