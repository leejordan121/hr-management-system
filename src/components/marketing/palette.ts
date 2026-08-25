// A small rotating accent palette used only by the public marketing pages,
// so feature/category cards don't all read as the same flat primary-blue
// tint. Deliberately not touching the shared shadcn CSS tokens in
// globals.css -- those drive the actual dashboard, where a calmer, uniform
// palette is the right call. The marketing site gets to be louder.
export const ACCENTS = [
  { gradient: "bg-gradient-to-br from-indigo-500 to-blue-600", ring: "ring-indigo-500/20", border: "border-l-indigo-500" },
  { gradient: "bg-gradient-to-br from-violet-500 to-purple-600", ring: "ring-violet-500/20", border: "border-l-violet-500" },
  { gradient: "bg-gradient-to-br from-teal-500 to-emerald-600", ring: "ring-teal-500/20", border: "border-l-teal-500" },
  { gradient: "bg-gradient-to-br from-amber-400 to-orange-500", ring: "ring-amber-500/20", border: "border-l-amber-500" },
  { gradient: "bg-gradient-to-br from-rose-500 to-pink-600", ring: "ring-rose-500/20", border: "border-l-rose-500" },
  { gradient: "bg-gradient-to-br from-sky-500 to-cyan-600", ring: "ring-sky-500/20", border: "border-l-sky-500" },
  { gradient: "bg-gradient-to-br from-fuchsia-500 to-purple-600", ring: "ring-fuchsia-500/20", border: "border-l-fuchsia-500" },
  { gradient: "bg-gradient-to-br from-emerald-500 to-teal-600", ring: "ring-emerald-500/20", border: "border-l-emerald-500" },
] as const;

export function iconClasses(index: number): string {
  return `${accentAt(index).gradient} text-white`;
}

export function accentAt(index: number) {
  return ACCENTS[index % ACCENTS.length];
}
