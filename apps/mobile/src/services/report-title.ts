/** Decode stored URI-encoded filenames once, preserving malformed or literal percent text. */
export function reportTitle(title: string) {
  try {
    return decodeURIComponent(title);
  } catch {
    return title;
  }
}
