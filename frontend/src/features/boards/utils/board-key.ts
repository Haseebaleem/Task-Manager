/** Same rule as the server: "Website relaunch" -> "WR", "Marketing" -> "MAR". */
export function keyFromName(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  let key = words.length > 1 ? words.map((w) => w[0]).join("").slice(0, 4) : (words[0] ?? "").slice(0, 3);
  if (!/^[A-Z]/.test(key)) key = `T${key}`;
  return key.length >= 2 ? key : "TASK";
}
