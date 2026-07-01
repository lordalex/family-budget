// Convert a CSS declaration string ("padding:10px; background:red") into a React
// style object. This lets the design's inline styles be pasted verbatim, keeping
// the port pixel-accurate. No CSS values in this design contain ';' or a colon
// outside the property separator, so splitting on those is safe.

export function css(str) {
  const out = {};
  if (!str) return out;
  for (const decl of str.split(';')) {
    const t = decl.trim();
    if (!t) continue;
    const idx = t.indexOf(':');
    if (idx === -1) continue;
    const prop = t.slice(0, idx).trim();
    const value = t.slice(idx + 1).trim();
    const camel = prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[camel] = value;
  }
  return out;
}
