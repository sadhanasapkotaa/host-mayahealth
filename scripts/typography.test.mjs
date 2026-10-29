import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(
  new URL("../apps/mobile/package.json", import.meta.url),
);
const ts = require("typescript");
const source = readFileSync(
  new URL("../packages/i18n/src/typography.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const {
  hasDevanagari,
  resolveDevanagariStyle: resolve,
  resolveLocalizedStyle,
  textLayoutKey,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const families = {
  regular: "regular",
  medium: "medium",
  semiBold: "semiBold",
  bold: "bold",
};
const samples = [
  "नमस्ते",
  "विद्यार्थी",
  "शिक्षा",
  "हिँड्नुहोस्",
  "नेपाली भाषा",
  "कृपया आफ्नो नाम लेख्नुहोस्",
  "दर्ता गर्नुहोस्",
  "किँ",
];

test("detects every supplied sample, mixed strings and arrays", () => {
  for (const sample of samples)
    assert.equal(hasDevanagari(`English ${sample}`), true);
  assert.equal(hasDevanagari(["EN", samples]), true);
  assert.equal(hasDevanagari("English 123"), false);
});

test("maps all named and numeric weights to actual faces", () => {
  for (const [name, weight] of [
    ["regular", 400],
    ["medium", 500],
    ["semiBold", 600],
    ["bold", 700],
  ]) {
    assert.equal(
      resolve({ fontWeight: weight }, families, "ios").fontFamily,
      name,
    );
    assert.equal(
      resolve({ fontFamily: `Gilroy-${name}` }, families, "ios").fontFamily,
      name,
    );
  }
});

test("uses a floor without inflating already sufficient line spacing", () => {
  assert.equal(
    resolve({ fontSize: 16, lineHeight: 24 }, families, "ios").lineHeight,
    24,
  );
  assert.equal(
    resolve({ fontSize: 20, lineHeight: 22 }, families, "web").lineHeight,
    30,
  );
  assert.equal(
    resolve({ fontSize: 12, lineHeight: 22 }, families, "android").lineHeight,
    22,
  );
});

test("separates iOS single-line inputs from multiline and Android", () => {
  const style = { fontSize: 16, lineHeight: 24 };
  assert.equal(resolve(style, families, "ios", true).lineHeight, undefined);
  assert.equal(resolve(style, families, "ios", true, true).lineHeight, 24);
  assert.equal(
    resolve(style, families, "android", true).includeFontPadding,
    true,
  );
  assert.equal(resolve(style, families, "ios").includeFontPadding, undefined);
});

for (const [face, weight] of [
  ["Regular", 400],
  ["Medium", 500],
  ["SemiBold", 600],
  ["Bold", 700],
]) {
  test(`${face} has official metrics and weight`, () => {
    const font = readFileSync(
      new URL(
        `../packages/brand-assets/assets/fonts/NotoSansDevanagari-${face}.ttf`,
        import.meta.url,
      ),
    );
    const tables = {};
    for (let i = 0; i < font.readUInt16BE(4); i++) {
      const offset = 12 + i * 16;
      tables[font.toString("ascii", offset, offset + 4)] = font.readUInt32BE(
        offset + 8,
      );
    }
    assert.equal(font.readUInt16BE(tables.head + 18), 1000);
    assert.equal(font.readInt16BE(tables.hhea + 4), 896);
    assert.equal(font.readInt16BE(tables.hhea + 6), -408);
    assert.equal(font.readUInt16BE(tables["OS/2"] + 4), weight);
  });
}

test("ten language round trips restore identical immutable styles and layout keys", () => {
  const base = Object.freeze({
    fontFamily: "Gilroy-Bold",
    fontSize: 15,
    lineHeight: 23,
    letterSpacing: 1,
    textTransform: "uppercase",
    minHeight: 48,
  });
  for (const platform of ["ios", "android", "web"]) {
    const english = resolveLocalizedStyle(base, families, platform, false);
    const nepali = resolveLocalizedStyle(base, families, platform, true);
    assert.deepEqual(english, base);
    for (let cycle = 0; cycle < 10; cycle++) {
      assert.deepEqual(
        resolveLocalizedStyle(base, families, platform, false),
        english,
      );
      assert.deepEqual(
        resolveLocalizedStyle(base, families, platform, true),
        nepali,
      );
      assert.equal(
        textLayoutKey(
          resolveLocalizedStyle(base, families, platform, true),
          platform,
        ),
        textLayoutKey(nepali, platform),
      );
    }
    if (platform === "ios")
      assert.notEqual(
        textLayoutKey(english, platform),
        textLayoutKey(nepali, platform),
      );
    else assert.equal(textLayoutKey(nepali, platform), undefined);
  }
});

test("iOS single-line inputs omit lineHeight in either language without changing geometry", () => {
  const base = Object.freeze({
    fontFamily: "Gilroy-Regular",
    fontSize: 19,
    lineHeight: 24,
    minHeight: 58,
    paddingHorizontal: 12,
  });
  for (const devanagari of [false, true, false, true]) {
    const input = resolveLocalizedStyle(
      base,
      families,
      "ios",
      devanagari,
      true,
    );
    assert.equal(Object.hasOwn(input, "lineHeight"), false);
    assert.equal(input.minHeight, 58);
    assert.equal(input.paddingHorizontal, 12);
  }
  assert.equal(base.lineHeight, 24);
  assert.equal(
    resolveLocalizedStyle(base, families, "ios", false, true, true).lineHeight,
    24,
  );
  assert.equal(
    resolveLocalizedStyle(base, families, "android", false, true).lineHeight,
    24,
  );
});

test("non-typographic updates do not recreate iOS display text", () => {
  const style = { fontFamily: "regular", fontSize: 16, lineHeight: 24 };
  assert.equal(
    textLayoutKey(style, "ios"),
    textLayoutKey({ ...style, color: "red", marginTop: 8 }, "ios"),
  );
});
