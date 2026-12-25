// Genera src/lib/icon-paths.json con los iconos que usa src/lib/icon-catalog.ts.
// Se corre a mano cuando cambia el catálogo; el resultado se commitea (el deploy no descarga nada).
// Uso: node scripts/build-icons.mjs
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ICON_CATALOG, ICON_PREFIXES } from '../src/lib/icon-catalog.ts';

const PACKAGES = { si: 'simple-icons@16.41.0', lu: 'lucide-static@1.96.0' };
// Licencias que piden atribución o tienen términos propios: usar un pictograma en su lugar.
const LICENSES_OK = ['MIT', 'Apache-2.0', 'CC0-1.0', 'ISC'];

const tmp = mkdtempSync(join(tmpdir(), 'icons-'));
try {
  for (const spec of Object.values(PACKAGES)) execSync(`npm pack ${spec} --silent --ignore-scripts`, { cwd: tmp, stdio: 'ignore' });
  for (const [k, spec] of Object.entries(PACKAGES)) {
    execSync(`mkdir ${k}`, { cwd: tmp });
    execSync(`tar -xzf ${spec.replace('@', '-')}.tgz -C ${k}`, { cwd: tmp });
  }
  const data = JSON.parse(readFileSync(join(tmp, 'si/package/data/simple-icons.json'), 'utf8'));
  const slug = (i) => i.slug ?? i.title.toLowerCase().replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]/g, '');
  const brands = new Map(data.map((i) => [slug(i), i]));

  const errors = [];
  const seen = new Map();
  for (const e of ICON_CATALOG) {
    for (const n of new Set([e.es, e.en, ...e.aliases].map((x) => x.toLowerCase()))) {
      if (seen.has(n)) errors.push(`"${n}" está repetido: ${seen.get(n)} y ${e.es}`);
      seen.set(n, e.es);
    }
  }
  for (const [p, name] of ICON_PREFIXES) if (!ICON_CATALOG.some((e) => e.es === name)) errors.push(`prefijo ${p}: no existe "${name}"`);

  /** Contraste contra blanco: los logos muy claros se dibujan con el color del texto. */
  const contrast = (hex) => {
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
  };
  const out = {};
  for (const id of [...new Set(ICON_CATALOG.map((e) => e.icon))].sort()) {
    const [set, name] = id.split(':');
    let svg;
    try {
      svg = readFileSync(join(tmp, set, 'package/icons', `${name}.svg`), 'utf8');
    } catch {
      errors.push(`no existe el icono ${id}`);
      continue;
    }
    const body = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/<title>[\s\S]*?<\/title>/, '').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].replace(/\s*\n\s*/g, '').replace(/ \/>/g, '/>');
    if (set === 'si') {
      const b = brands.get(name);
      if (b?.license && !LICENSES_OK.includes(b.license.type)) errors.push(`${id}: licencia ${b.license.type}`);
      out[id] = { body, ...(b && contrast(b.hex) >= 2 ? { color: `#${b.hex}` } : {}) };
    } else out[id] = { body };
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    writeFileSync(new URL('../src/lib/icon-paths.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
    console.log(`${Object.keys(out).length} iconos para ${ICON_CATALOG.length} entradas (${seen.size} nombres)`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
