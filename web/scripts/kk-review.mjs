// Writes KK_REVIEW.md: every Kazakh UI string next to its Russian source, for a native speaker to check.
// Run: npm run kk-review (Node 22.18+ strips TypeScript types natively).
import { writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

// The dictionaries import each other without an extension, as the bundler allows; Node needs ".ts".
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/.*(?<!\.ts)$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { kk } = await import("../lib/i18n/kk.ts");
const { ru } = await import("../lib/i18n/ru.ts");

const cell = (s) => s.replaceAll("|", "\\|").replaceAll("\n", " ");
const rows = Object.keys(ru).map((key) => `| \`${key}\` | ${cell(ru[key])} | ${cell(kk[key])} |`);
const text = `# Kazakh strings for native review

All interface texts in Kazakh were written without a native speaker. Please check grammar, terms
and tone (plain, short, no hype). Edit \`kk.ts\`, \`farm.kk.ts\`, \`rotation.kk.ts\` or \`time.kk.ts\` in \`lib/i18n\`, then run \`npm run kk-review\` to refresh this file.

Terms to confirm first: SMAI and NDVI are kept as Latin abbreviations; "декада" is written as "декада";
"дабыл" is used for "alarm"; "нүкте" for "point"; "егіс" for "crops in the field".

Entity names (regions, soils, crops, growth stages) and all advice texts come from the dataset
and are not listed here.

| Key | Russian (source) | Kazakh (to review) |
| --- | --- | --- |
${rows.join("\n")}
`;
writeFileSync(new URL("../KK_REVIEW.md", import.meta.url), text, "utf8");
console.log(`Wrote ${rows.length} rows to KK_REVIEW.md`);