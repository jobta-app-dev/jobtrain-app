import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
const files = readdirSync(root, { recursive: true }).filter((path) => path.endsWith(".css"));
assert.ok(files.length, "Build the app before checking its styles.");
const css = files.map((path) => readFileSync(join(root, path), "utf8")).join("\n");
assert.ok(!/@(?:apply|theme|custom-variant)\s/.test(css), "Production CSS contains unprocessed Tailwind directives.");
assert.match(css, /\.flex\s*\{\s*display:\s*flex\s*[;}]/, "Production CSS is missing generated layout utilities.");
console.log("PASS production Tailwind directives and layout utilities are compiled");
