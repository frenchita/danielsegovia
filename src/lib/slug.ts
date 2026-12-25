/** Slug de un tag: "Brechas de datos" → "brechas-de-datos", "C#" → "c-sharp", "C++" → "c-plus-plus". */
export function tagSlug(name: string): string {
  return name
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}
