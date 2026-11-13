/** Two-letter avatar initials from a full name, falling back to the email's first two letters. */
export function initialsOf(
  fullName: string | undefined,
  email: string,
): string {
  const words = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return email.slice(0, 2).toUpperCase();
}
