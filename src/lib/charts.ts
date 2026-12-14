// Gráficos a partir de tablas HTML: <table class="chart-bar | chart-line | chart-stats">.
// Lo usan la API (valida y avisa) y el sitio (dibuja en el build, sin JavaScript en el navegador).
// Si una tabla no se puede graficar, se muestra como tabla común: nunca se pierde el dato.

import type { Locale } from './categories';

export const CHART_TYPES = ['chart-bar', 'chart-line', 'chart-stats'] as const;
type ChartType = (typeof CHART_TYPES)[number];

interface Num {
  value: number;
  /** Texto antes y después del número, con sus espacios ("US$ ", " M"). */
  prefix: string;
  suffix: string;
}
interface Chart {
  type: ChartType;
  /** Todos los textos son HTML ya escapado y sin tags. */
  title: string;
  head: string[];
  rows: string[][];
  /** Valores numéricos por fila y serie (vacío en chart-stats). */
  values: Num[][];
}

const TABLE_RE = /<table\b([^>]*)>([\s\S]*?)<\/table\s*>/gi;
const chartClass = (attrs: string) => attrs.match(/\bclass\s*=\s*["']?(chart-[a-z]+)/i)?.[1]?.toLowerCase();

const inner = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const attr = (s: string) => s.replace(/"/g, '&quot;');
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_m, h: string) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff)))
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Math.min(Number(d), 0x10ffff)))
    .replace(/&nbsp;/g, ' ').replace(/&minus;/g, '-').replace(/&euro;/g, '€').replace(/&amp;/g, '&');
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const NUMBER_FORMAT: Record<Locale, { re: RegExp; group: string; example: string }> = {
  es: { re: /^(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/, group: '.', example: '1.234,5' },
  en: { re: /^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/, group: ',', example: '1,234.5' },
};

function parseNumber(cell: string, locale: Locale): Num {
  const text = decode(cell).replace(/[−–]/g, '-').replace(/[~≈]\s*/g, '').replace(/\s+/g, ' ').trim();
  const found = [...text.matchAll(/(?<![\p{L}\d.,])[+-]?\d[\d.,]*/gu)];
  if (found.length !== 1) throw new Error(`"${cell}" tiene que contener un solo número`);
  const raw = found[0][0].replace(/[.,]+$/, '');
  const at = found[0].index;
  const { re, group, example } = NUMBER_FORMAT[locale];
  const digits = raw.replace(/^[+-]/, '');
  if (!re.test(digits)) throw new Error(`"${cell}" no usa el formato numérico de "${locale}" (ejemplo: ${example})`);
  let prefix = text.slice(0, at);
  let negative = raw.startsWith('-');
  if (prefix.includes('-')) {
    negative = true;
    prefix = prefix.replace('-', '');
  }
  const abs = Number(digits.split(group).join('').replace(',', '.'));
  return { value: negative ? -abs : abs, prefix, suffix: text.slice(at + raw.length) };
}

const between = (n: number, min: number, max: number, what: string) => {
  if (n < min || n > max) throw new Error(`necesita entre ${min} y ${max} ${what} (tiene ${n})`);
};

/** Interpreta una tabla como gráfico. Lanza un Error con el motivo si no es posible. */
function parseChart(type: string, body: string, locale: Locale): Chart {
  if (!(CHART_TYPES as readonly string[]).includes(type)) throw new Error(`tipo desconocido; los válidos son ${CHART_TYPES.join(', ')}`);
  if (/<table\b/i.test(body)) throw new Error('no puede tener tablas anidadas');
  if (/(col|row)span/i.test(body)) throw new Error('no puede usar colspan ni rowspan');

  const title = inner(body.match(/<caption\b[^>]*>([\s\S]*?)<\/caption\s*>/i)?.[1] ?? '');
  if (!title) throw new Error('falta <caption> con el título del gráfico');
  const all = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map((tr) =>
    [...tr[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].map((c) => ({ th: c[1].toLowerCase() === 'th', text: inner(c[2]) })),
  );
  const [first, ...rest] = all;
  if (!first?.length || !first.every((c) => c.th)) throw new Error('la primera fila tiene que ser el encabezado, con <th>');
  const head = first.map((c) => c.text);
  const rows = rest.map((r) => r.map((c) => c.text));
  if (rows.some((r) => r.length !== head.length)) throw new Error('todas las filas necesitan la misma cantidad de celdas que el encabezado');
  if (rows.some((r) => !r[0] || !r[1])) throw new Error('hay celdas vacías');

  if (type === 'chart-stats') {
    between(head.length, 2, 3, 'columnas');
    between(rows.length, 2, 4, 'filas');
    for (const r of rows) {
      if (!/\d/.test(decode(r[1]))) throw new Error(`"${r[1]}" no contiene una cifra`);
      if (decode(r[1]).length > 16) throw new Error(`"${r[1]}" es demasiado largo para una cifra destacada (máximo 16 caracteres)`);
    }
    return { type, title, head, rows, values: [] };
  }

  if (type === 'chart-bar') {
    if (head.length !== 2) throw new Error(`necesita exactamente 2 columnas (tiene ${head.length})`);
    between(rows.length, 3, 12, 'filas');
  } else {
    between(head.length, 2, 4, 'columnas');
    between(rows.length, 3, 36, 'filas');
  }
  const values = rows.map((r) => r.slice(1).map((c) => parseNumber(c, locale)));
  const flat = values.flat();
  const unit = (n: Num) => `${n.prefix.trim()}|${n.suffix.trim()}`;
  if (new Set(flat.map(unit)).size > 1) throw new Error('todos los valores tienen que usar la misma unidad, escrita igual');
  if (type === 'chart-bar') {
    if (flat.some((n) => n.value < 0)) throw new Error('las barras no admiten valores negativos');
    if (flat.every((n) => n.value === 0)) throw new Error('todos los valores son cero');
  }
  return { type: type as ChartType, title, head, rows, values };
}

const dropClass = (attrs: string) => attrs.replace(/\s*\bclass\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, '');

/** Para la API: deja como tabla común lo que no se puede graficar y explica por qué. */
export function checkCharts(html: string, locale: Locale): { html: string; warnings: string[] } {
  const warnings: string[] = [];
  const out = html.replace(TABLE_RE, (table, attrs: string, body: string) => {
    const type = chartClass(attrs);
    if (!type) return table;
    try {
      parseChart(type, body, locale);
      return table;
    } catch (e) {
      warnings.push(`translations.${locale}: ${type} se guardó como tabla común: ${(e as Error).message}`);
      return `<table${dropClass(attrs)}>${body}</table>`;
    }
  });
  return { html: out, warnings };
}

// ---------------------------------------------------------------- render

function renderBar(c: Chart): string {
  const max = Math.max(...c.values.map((v) => v[0].value));
  // Ancho fijo para los valores: así todas las barras comparten la misma escala.
  const w = (Math.max(...c.rows.map((r) => decode(r[1]).length)) * 0.52 + 0.3).toFixed(1);
  const rows = c.rows
    .map(([label, value], i) => {
      const pct = ((c.values[i][0].value / max) * 100).toFixed(2);
      return `<tr><th scope="row">${label}</th><td><span class="bar-cell"><span class="bar-track"><span class="bar" style="width:${pct}%"></span></span><span class="bar-value" style="width:${w}em">${value}</span></span></td></tr>`;
    })
    .join('');
  return `<table class="bars"><thead><tr><th scope="col">${c.head[0]}</th><th scope="col">${c.head[1]}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const renderStats = (c: Chart) =>
  `<dl class="stats">${c.rows
    .map(([label, value, detail]) => `<div class="stat"><dt>${label}</dt><dd class="stat-value">${value}</dd>${detail ? `<dd class="stat-detail">${detail}</dd>` : ''}</div>`)
    .join('')}</dl>`;

/** Escala con cortes redondos (1, 2, 2,5 o 5 × 10ⁿ). Arranca en cero salvo que la variación quede aplastada. */
function scale(values: number[]): number[] {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo >= 0 && lo < hi * 0.8) lo = 0;
  if (hi <= 0 && hi > lo * 0.8) hi = 0;
  if (lo === hi) [lo, hi] = lo === 0 ? [0, 1] : [Math.min(0, lo), Math.max(0, hi)];
  const raw = (hi - lo) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999)!;
  const ticks: number[] = [];
  const end = Math.ceil(hi / step - 1e-9);
  for (let i = Math.floor(lo / step + 1e-9); i <= end; i++) ticks.push(Number((i * step).toPrecision(12)));
  return ticks;
}

function renderLine(c: Chart, locale: Locale): string {
  const { prefix, suffix } = c.values[0][0];
  const ticks = scale(c.values.flat().map((v) => v.value));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const x = (i: number) => Number(((i / (c.rows.length - 1)) * 100).toFixed(2));
  const y = (v: number) => Number((100 - ((v - lo) / (hi - lo)) * 100).toFixed(2));
  const fmt = (v: number) => `${v < 0 ? '-' : ''}${escape(prefix)}${Math.abs(v).toLocaleString(locale === 'es' ? 'es-AR' : 'en-US', { maximumFractionDigits: 6 })}${escape(suffix)}`;

  const series = c.head.slice(1);
  const last = c.rows.length - 1;
  const grid = ticks.map((v) => `<line x1="0" x2="100" y1="${y(v)}" y2="${y(v)}"/>`).join('');
  const lines = series.map((_s, s) => `<polyline class="s${s}" points="${c.values.map((r, i) => `${x(i)},${y(r[s].value)}`).join(' ')}"/>`).join('');
  const dots = series
    .map((name, s) => c.rows.map((r, i) => `<span class="dot s${s}" style="left:${x(i)}%;top:${y(c.values[i][s].value)}%" title="${attr(`${name} · ${r[0]}: ${r[s + 1]}`)}"></span>`).join(''))
    .join('');
  // Pocas etiquetas en el eje para que no se pisen en el celular: extremos y, si hay centro exacto, el medio.
  const marks = last % 2 === 0 ? [0, last / 2, last] : [0, last];
  const xs = marks.map((i) => `<span class="${i === 0 ? 'x-first' : i === last ? 'x-last' : 'x-mid'}">${c.rows[i][0]}</span>`).join('');
  const legend = series.length > 1
    ? `<ul class="legend">${series.map((name, s) => `<li><span class="key s${s}"></span>${name}: <b>${c.rows[last][s + 1]}</b> (${c.rows[last][0]})</li>`).join('')}</ul>`
    : `<p class="legend">${series[0]}: <b>${c.rows[last][1]}</b> (${c.rows[last][0]})</p>`;
  const t = locale === 'es' ? 'Ver los datos' : 'View the data';
  const row = (cells: string[], th: boolean) => `<tr>${cells.map((x) => (th ? `<th scope="col">${x}</th>` : `<td>${x}</td>`)).join('')}</tr>`;
  const widest = Math.max(...ticks.map((v) => decode(fmt(v)).length));

  return (
    `<div class="chart-plot" aria-hidden="true" data-pagefind-ignore>${legend}` +
    `<div class="plot" style="margin-left:${(widest * 0.55 + 0.8).toFixed(1)}em"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><g class="grid">${grid}</g>${lines}</svg>` +
    `${ticks.map((v) => `<span class="y" style="top:${y(v)}%">${fmt(v)}</span>`).join('')}${dots}<div class="x">${xs}</div></div></div>` +
    `<details class="chart-data"><summary>${t}</summary><div class="table-wrap"><table><thead>${row(c.head, true)}</thead><tbody>${c.rows.map((r) => row(r, false)).join('')}</tbody></table></div></details>`
  );
}

/** Para el sitio: reemplaza las tablas por gráficos (o por la tabla con scroll horizontal). */
export function renderTables(html: string, locale: Locale): string {
  return html.replace(TABLE_RE, (_table, attrs: string, body: string) => {
    const type = chartClass(attrs);
    if (type) {
      try {
        const c = parseChart(type, body, locale);
        const content = c.type === 'chart-bar' ? renderBar(c) : c.type === 'chart-line' ? renderLine(c, locale) : renderStats(c);
        return `<figure class="chart ${c.type}"><figcaption>${c.title}</figcaption>${content}</figure>`;
      } catch {
        /* no se puede graficar: sigue como tabla común */
      }
    }
    return `<div class="table-wrap"><table${type ? dropClass(attrs) : attrs}>${body}</table></div>`;
  });
}
