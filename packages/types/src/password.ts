/** Passwords are never trimmed; bcrypt accepts at most 72 UTF-8 bytes. */
export function validNewPassword(value: string): boolean {
  let bytes = 0;
  const characters = Array.from(value);
  for (const character of characters) {
    const point = character.codePointAt(0)!;
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return characters.length >= 12 && bytes <= 72;
}
