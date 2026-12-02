import type { ru } from "./ru";

// Every language must provide exactly the keys of the Russian reference.
// A missing or extra key is a TypeScript error.
export type Dict = { [K in keyof typeof ru]: string };
export type DictKey = keyof Dict;
