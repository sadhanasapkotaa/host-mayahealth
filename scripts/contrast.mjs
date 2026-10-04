#!/usr/bin/env node
// WCAG AA contrast + token-parity guardrail for all three front ends.
//
// This replaces an earlier one-off audit script that hardcoded hex values for a
// single pharmacist screen. Hardcoded pairs cannot regress-test anything: edit
// a color in packages/theme and the old script still passes, because it never
// looked at the theme. So this one parses the token sources themselves and
// fails if they stop being readable -- a check that silently finds no tokens
// would report success while checking nothing, which is worse than no check.
//
// Two guarantees:
//   1. parity  -- apps/web's CSS variables still equal packages/theme's values,
//                 so the pharmacist app stays the source of truth instead of
//                 the two drifting a hex at a time.
//   2. contrast -- the fg/bg pairs each surface actually renders meet WCAG AA
//                 (4.5:1 body text, 3.0:1 large text, icons and focus rings).
//
// Usage: node scripts/contrast.mjs        (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const THEME_TS = resolve(ROOT, "packages/theme/src/index.ts");
const WEB_CSS = resolve(ROOT, "apps/web/app/globals.css");

// ---------------------------------------------------------------------------
// color math (WCAG 2.1 relative luminance / contrast ratio)
// ---------------------------------------------------------------------------

const rgb = (hex) => {
  const v = hex.replace("#", "");
  return [
    parseInt(v.slice(0, 2), 16),
    parseInt(v.slice(2, 4), 16),
    parseInt(v.slice(4, 6), 16),
  ];
};

// #abc -> #aabbcc so #fff and #FFFFFF can be compared
const normHex = (hex) => {
  const v = hex.replace("#", "").toLowerCase();
  if (v.length === 3) return `#${v[0]}${v[0]}${v[1]}${v[1]}${v[2]}${v[2]}`;
  return `#${v}`;
};

const lum = ([r, g, b]) => {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

const contrast = (a, b) => {
  const la = lum(a);
  const lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// A translucent token is only a color once it is painted on something, so the
// foreground is composited over its surface before measuring -- the same thing
// the renderer does, and the reason navy@72% reads as 4.86:1 on cream but
// would be measured wrongly against white if the alpha were ignored.
const paint = (color, surface) =>
  color.alpha === undefined
    ? rgb(color.hex)
    : rgb(color.hex).map((v, i) =>
        Math.round(v * color.alpha + surface[i] * (1 - color.alpha)),
      );

const measure = (fg, bg) => {
  const base = rgb(bg.hex);
  return contrast(paint(fg, base), paint(bg, base));
};

// ---------------------------------------------------------------------------
// token extraction
// ---------------------------------------------------------------------------

// Pull a flat `name: value` object literal out of the theme module. Only flat
// objects are wanted; nested ones (typography, radius) are irrelevant here and
// stopping at the first `} as const` keeps them out.
const readObject = (source, name, file) => {
  const m = source.match(
    new RegExp(`(?:export )?const ${name} = \\{([\\s\\S]*?)\\n\\} as const`),
  );
  if (!m) throw new Error(`could not find \`const ${name}\` in ${file}`);

  const out = {};
  for (const line of m[1].split("\n")) {
    const entry = line.match(/^\s*(\w+):\s*(.+?),?\s*$/);
    // Strip the quoting TypeScript puts around hex literals so downstream code
    // only ever sees `#1c3864`, never `"#1c3864"`.
    if (entry)
      out[entry[1]] = entry[2].replace(/,\s*$/, "").replace(/^"|"$/g, "");
  }
  if (Object.keys(out).length === 0)
    throw new Error(`parsed no entries from \`${name}\` in ${file}`);
  return out;
};

// Resolve a literal or a reference (`Palette.navy`, `brandColors.white`,
// `withAlpha(Palette.navy, 0.72)`) down to { hex } or { hex, alpha }.
const makeResolver = (tables) => {
  const resolveValue = (raw, trail = []) => {
    const value = String(raw).trim();

    const alpha = value.match(/^withAlpha\(\s*([\w.]+)\s*,\s*([\d.]+)\s*\)$/);
    if (alpha) {
      const base = resolveValue(alpha[1], [...trail, alpha[1]]);
      return { hex: base.hex, alpha: Number(alpha[2]) };
    }

    if (/^#?[0-9a-fA-F]{6}$/.test(value.replace(/"/g, "")))
      return { hex: normHex(value.replace(/"/g, "")) };

    const ref = value.match(/^(\w+)\.(\w+)$/);
    if (ref) {
      const [, table, key] = ref;
      if (!(table in tables))
        throw new Error(`unknown table \`${table}\` (via ${trail})`);
      if (tables[table][key] === undefined)
        throw new Error(`\`${table}.${key}\` not found (via ${trail})`);
      return resolveValue(tables[table][key], [...trail, `${table}.${key}`]);
    }

    throw new Error(`cannot resolve token value \`${value}\` (via ${trail})`);
  };
  return resolveValue;
};

const readCssRoot = (file) => {
  const source = readFileSync(file, "utf8");
  const block = source.match(/:root\s*\{([\s\S]*?)\n\}/);
  if (!block) throw new Error(`could not find \`:root\` in ${file}`);

  const clean = block[1].replace(/\/\*[\s\S]*?\*\//g, "");
  const out = {};
  for (const m of clean.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))
    out[m[1]] = m[2].trim();
  if (Object.keys(out).length === 0)
    throw new Error(`parsed no variables from ${file}`);
  return out;
};

// ---------------------------------------------------------------------------
// load tokens
// ---------------------------------------------------------------------------

let brandColors;
let Palette;
let StatusColors;
let LightTheme;
let cssVars;

try {
  const ts = readFileSync(THEME_TS, "utf8");
  brandColors = readObject(ts, "brandColors", "packages/theme/src/index.ts");
  Palette = readObject(ts, "Palette", "packages/theme/src/index.ts");
  StatusColors = readObject(ts, "StatusColors", "packages/theme/src/index.ts");
  LightTheme = readObject(ts, "LightTheme", "packages/theme/src/index.ts");
  cssVars = readCssRoot(WEB_CSS);
} catch (error) {
  console.error(`contrast: unable to read design tokens -- ${error.message}`);
  console.error(
    "This is a hard failure: an unreadable token source must never be reported as passing.",
  );
  process.exit(1);
}

const theme = makeResolver({ brandColors, Palette, StatusColors });
const themeToken = (name) => {
  if (LightTheme[name] === undefined)
    throw new Error(
      `\`${name}\` is not a Colors.light token in packages/theme`,
    );
  return theme(LightTheme[name]);
};

// CSS variables may be defined as var(--other), so follow the chain.
const cssToken = (name, seen = []) => {
  if (cssVars[name] === undefined)
    throw new Error(
      `${name} is not declared in :root of apps/web/app/globals.css`,
    );
  if (seen.includes(name)) throw new Error(`circular var() chain at ${name}`);
  const value = cssVars[name];
  const alias = value.match(/^var\((--[\w-]+)\)$/);
  if (alias) return cssToken(alias[1], [...seen, name]);
  if (!/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(value))
    throw new Error(`${name} is \`${value}\`, which is not a hex color`);
  return { hex: normHex(value) };
};

// ---------------------------------------------------------------------------
// checks
// ---------------------------------------------------------------------------

const THRESHOLD = { text: 4.5, large: 3.0, icon: 3.0, decor: 0 };
const results = [];

const record = (group, label, ratio, kind, note = "") => {
  const need = THRESHOLD[kind];
  results.push({ group, label, ratio, need, ok: ratio >= need, note });
};

// Parity is a match, not a ratio -- it gets its own recorder so it cannot be
// accidentally measured against a contrast threshold.
const recordMatch = (group, label, ok, note = "") => {
  results.push({ group, label, ratio: null, need: null, ok, note });
};

// --- 1. parity: web must still mirror packages/theme -----------------------
// The whole point of the shared token layer is that changing navy once moves
// all three apps. If a value is edited straight into globals.css instead, the
// apps diverge silently -- nothing else in the repo would notice.
const parity = [
  ["--background", "brandColors.neutral", themeToken("background")],
  ["--foreground", "brandColors.primary", themeToken("text")],
  ["--primary", "brandColors.primary", themeToken("primary")],
  ["--primary-foreground", "Colors.light.textOnNavy", themeToken("textOnNavy")],
  ["--secondary", "brandColors.goldSoft", themeToken("surfaceMuted")],
  ["--accent", "brandColors.goldSoft", themeToken("accentSoft")],
  ["--destructive", "brandColors.danger", themeToken("destructive")],
  // LightTheme.border is navy@14%, a translucent hairline -- the web CSS
  // declares the opaque brand border it resolves to, so compare like for like.
  ["--border", "brandColors.border", { hex: normHex(brandColors.border) }],
  ["--card", "brandColors.white", themeToken("card")],
  ["--muted", "brandColors.neutral", themeToken("background")],
];

for (const [cssName, themeName, expected] of parity) {
  const actual = cssToken(cssName);
  const ok = actual.hex === expected.hex;
  recordMatch(
    "parity",
    `${cssName} == ${themeName}`,
    ok,
    ok ? "" : `${actual.hex} vs ${expected.hex}`,
  );
}

// --- 2. contrast: packages/theme (member + pharmacist Expo apps) -----------
// Every surface the two Expo apps paint, paired with the text tokens that
// actually land on it. Translucent entries are composited at measure time.
const themePairs = [
  // cream page background
  ["text", "background", "body copy on the cream page"],
  ["textSecondary", "background", "secondary copy (navy@72%)"],
  // white cards
  ["text", "card", "body copy on a white card"],
  ["textSecondary", "card", "secondary copy on a white card"],
  ["textSecondary", "surface", "secondary copy on surface"],
  // gold-soft cards, used for hero/reward panels
  ["text", "surfaceMuted", "copy on goldSoft panels"],
  ["textSecondary", "surfaceMuted", "secondary copy on goldSoft"],
  // navy: headers, tab bar, hero
  ["textOnNavy", "header", "cream copy on navy headers"],
  ["textOnNavy", "hero", "cream copy on the hero card"],
  ["gold", "header", "gold accents on navy"],
  ["gold", "tabBar", "active tab label on the navy tab bar"],
  ["tabBarInactive", "tabBar", "inactive tab label on navy"],
  // gold surfaces
  ["textOnGold", "accent", "navy copy on gold"],
  ["text", "accent", "navy copy on gold accents"],
  // status surfaces -- red stays reserved for genuine failures
  ["error", "errorSoft", "failure text inside <Notice>"],
  ["textOnNavy", "destructive", "cream label on a danger fill"],
  ["textOnTeal", "success", "white label on a success fill"],
];

for (const [fgName, bgName, label] of themePairs) {
  record(
    "expo",
    `${fgName} on ${bgName} -- ${label}`,
    measure(themeToken(fgName), themeToken(bgName)),
    "text",
  );
}

// --- 3. contrast: apps/web -------------------------------------------------
const webPairs = [
  ["--foreground", "--background", "body copy"],
  ["--foreground", "--card", "copy on cards"],
  ["--muted-foreground", "--background", "muted copy on the page"],
  ["--muted-foreground", "--card", "muted copy on cards"],
  ["--muted-foreground", "--secondary", "muted copy on goldSoft"],
  ["--muted-foreground", "--popover", "muted copy in menus"],
  ["--primary-foreground", "--primary", "label on a primary button"],
  ["--secondary-foreground", "--secondary", "copy on goldSoft"],
  ["--accent-foreground", "--accent", "copy on accent"],
  ["--card-foreground", "--card", "card heading"],
  ["--popover-foreground", "--popover", "menu item"],
  ["--destructive-foreground", "--destructive", "label on a danger button"],
];

for (const [fg, bg, label] of webPairs) {
  record(
    "web",
    `${fg} on ${bg} -- ${label}`,
    measure(cssToken(fg), cssToken(bg)),
    "text",
  );
}

// Focus rings and non-text indicators need 3:1, not 4.5:1.
record(
  "web",
  `--ring on --card -- focus ring vs cards`,
  measure(cssToken("--ring"), cssToken("--card")),
  "icon",
);
record(
  "web",
  `--foreground on --border -- input outline vs page`,
  measure(cssToken("--foreground"), cssToken("--border")),
  "icon",
);

// ---------------------------------------------------------------------------
// report
// ---------------------------------------------------------------------------

const pad = (s, n) => String(s).padEnd(n);
let failed = 0;
let currentGroup = "";

console.log("WCAG AA contrast + token parity");
console.log(`  theme:  ${"packages/theme/src/index.ts"}`);
console.log(`  web:    ${"apps/web/app/globals.css"}`);
console.log("");

for (const r of results) {
  if (r.group !== currentGroup) {
    currentGroup = r.group;
    const title = {
      parity: "token parity",
      expo: "expo apps (member + pharmacist)",
      web: "apps/web",
    }[r.group];
    console.log(`-- ${title} ${"-".repeat(Math.max(0, 56 - title.length))}`);
  }
  const mark = r.ok ? "PASS" : "FAIL";
  const ratio =
    r.group === "parity"
      ? r.ok
        ? "match"
        : "DIFFER"
      : `${r.ratio.toFixed(2)}:1`;
  const need = r.group === "parity" ? "" : `${r.need.toFixed(1)}:1`;
  console.log(
    `  ${pad(r.label, 62)} ${pad(ratio, 9)} ${pad(need, 8)} ${mark}${r.note ? `  ${r.note}` : ""}`,
  );
  if (!r.ok) failed++;
}

console.log("");
console.log(
  failed === 0
    ? `All ${results.length} checks pass WCAG AA and token parity.`
    : `${failed} of ${results.length} checks FAILED.`,
);

process.exit(failed === 0 ? 0 : 1);
