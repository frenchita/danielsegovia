// Icono de un tag. Los logos son de Simple Icons y los pictogramas de Lucide (licencia ISC, © Lucide Icons and Contributors).
import { ICON_CATALOG, ICON_PREFIXES, type IconEntry, type IconKind } from './icon-catalog';
import paths from './icon-paths.json';
import { tagSlug } from './slug';

const PATHS = paths as Record<string, { body: string; color?: string }>;
const bySlug = new Map<string, IconEntry>();
for (const e of ICON_CATALOG) for (const n of [e.es, e.en, ...e.aliases]) if (!bySlug.has(tagSlug(n))) bySlug.set(tagSlug(n), e);

export interface TagIcon {
  kind: IconKind;
  /** Logo (relleno) o pictograma (trazo). */
  logo: boolean;
  /** Contenido del <svg viewBox="0 0 24 24">. */
  body: string;
  color?: string;
}

export function iconFor(slug: string): TagIcon | null {
  const prefix = ICON_PREFIXES.find(([p]) => slug.startsWith(p));
  const entry = bySlug.get(slug) ?? (prefix && bySlug.get(tagSlug(prefix[1])));
  if (!entry) return null;
  return { kind: entry.kind, logo: entry.icon.startsWith('si:'), ...PATHS[entry.icon] };
}
