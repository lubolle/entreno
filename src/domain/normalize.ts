/** Minúsculas, sin tildes y con espacios colapsados. Base para comparar nombres (R1.3, R5.1). */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
