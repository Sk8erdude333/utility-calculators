// Turns calculators/ and site/ into the finished website in docs/.
// Every folder in calculators/ becomes a page and a button on the home page.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const ROOT = __dirname;
const OUT = path.join(ROOT, "docs");
const FIELDS = ["order", "name", "summary", "symbol", "accent", "background"];

const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), "utf8");
const escapeHtml = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fill = (template, values) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Template needs a value for ${key}`);
    return values[key];
  });

function write(file, content) {
  const target = path.join(OUT, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

const calculators = fs
  .readdirSync(path.join(ROOT, "calculators"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name: id }) => {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Folder "${id}": use lowercase letters, numbers and dashes`);
    const info = JSON.parse(read("calculators", id, "info.json"));
    const missing = FIELDS.filter((field) => !(field in info));
    if (missing.length) throw new Error(`${id}/info.json is missing: ${missing.join(", ")}`);
    return { id, ...info };
  })
  .sort((a, b) => a.order - b.order);

fs.rmSync(OUT, { recursive: true, force: true });

// One page per calculator
for (const calc of calculators) {
  const bundle = esbuild.buildSync({
    stdin: {
      contents: `
        import React from "react";
        import { createRoot } from "react-dom/client";
        import Calculator from "./calculators/${calc.id}/calculator.jsx";
        createRoot(document.getElementById("root")).render(<Calculator />);
      `,
      loader: "jsx",
      resolveDir: ROOT,
    },
    bundle: true,
    minify: true,
    write: false,
    jsx: "automatic",
    target: "es2020",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  write(`${calc.id}/app.js`, bundle.outputFiles[0].text);
  write(
    `${calc.id}/index.html`,
    fill(read("site", "calculator.html"), {
      name: escapeHtml(calc.name),
      summary: escapeHtml(calc.summary),
      accent: calc.accent,
      background: calc.background,
    })
  );
}

// Home page
const cards = calculators
  .map(
    (calc) => `      <li>
        <a class="card" href="${calc.id}/" style="--accent: ${escapeHtml(calc.accent)}">
          <span class="symbol" aria-hidden="true">${escapeHtml(calc.symbol)}</span>
          <span class="text">
            <span class="name">${escapeHtml(calc.name)}</span>
            <span class="summary">${escapeHtml(calc.summary)}</span>
          </span>
        </a>
      </li>`
  )
  .join("\n");
write("index.html", fill(read("site", "home.html"), { cards }));

// App details used when the site is installed
write(
  "manifest.webmanifest",
  JSON.stringify(
    {
      ...JSON.parse(read("site", "manifest.json")),
      shortcuts: calculators.slice(0, 4).map((calc) => ({ name: calc.name, url: `./${calc.id}/` })),
    },
    null,
    2
  )
);
fs.cpSync(path.join(ROOT, "site", "icons"), path.join(OUT, "icons"), { recursive: true });
write(".nojekyll", "");

// Offline support: list every file, with a version that changes when any of them does
const files = listFiles(OUT).filter((file) => !file.endsWith(".nojekyll")).sort();
const hash = crypto.createHash("sha256").update(read("site", "sw.js"));
for (const file of files) hash.update(path.relative(OUT, file)).update(fs.readFileSync(file));
const urls = files.map(
  (file) => "./" + path.relative(OUT, file).split(path.sep).join("/").replace(/(^|\/)index\.html$/, "$1")
);
write(
  "sw.js",
  fill(read("site", "sw.js"), { version: hash.digest("hex").slice(0, 12), files: JSON.stringify(urls, null, 2) })
);

console.log(`Built ${calculators.length} calculators: ${calculators.map((calc) => calc.name).join(", ")}`);
