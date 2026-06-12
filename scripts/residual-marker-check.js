#!/usr/bin/env node

const fs = require("fs");
const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;

function usage() {
  console.error(
    "Usage: node scripts/residual-marker-check.js <file.js> [--strict-state-machine] [--check-hex-identifiers]",
  );
  process.exit(2);
}

const filePath = process.argv[2];
if (!filePath) usage();

const strictStateMachine = process.argv.includes("--strict-state-machine");
const checkHexIdentifiers = process.argv.includes("--check-hex-identifiers");
const source = fs.readFileSync(filePath, "utf8");

const checks = [
  ["boolean infinite loop", /while\s*\(\s*!!\s*\[\s*\]\s*\)/],
  ["ordered split table", /\.split\s*\(\s*(["'])\|\1\s*\)/],
  ["anti-tamper go identifier", /\bgo\b/],
  ["decoder-style function name", /\b[a-zA-Z_$][\w$]*_0x[a-fA-F0-9]+\b/],
];

if (checkHexIdentifiers) {
  checks.push(["hex obfuscated identifier", /\b_0x[a-fA-F0-9]+\b/]);
}

if (strictStateMachine) {
  checks.push(
    ["TypeScript try stack", /\.\s*trys\s*\.\s*push\b/],
    ["TypeScript async tuple return", /return\s+\[\s*0x[2345678]\b/],
  );
}

const hits = [];
for (const [name, pattern] of checks) {
  const match = source.match(pattern);
  if (match) {
    const before = source.slice(0, match.index);
    const line = before.split(/\r?\n/).length;
    hits.push({ name, line, sample: match[0] });
  }
}

if (strictStateMachine) {
  const ast = parser.parse(source, {
    sourceType: "script",
    errorRecovery: true,
  });

  traverse(ast, {
    SwitchStatement(path) {
      const discriminant = path.node.discriminant;
      if (
        discriminant.type === "MemberExpression" &&
        discriminant.property &&
        discriminant.property.type === "Identifier" &&
        discriminant.property.name === "label"
      ) {
        hits.push({
          name: "TypeScript state-machine switch",
          line: path.node.loc && path.node.loc.start.line,
          sample: "switch (*.label)",
        });
      }
    },
  });
}

if (hits.length > 0) {
  console.error(JSON.stringify({ ok: false, hits }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ ok: true, strictStateMachine, checkHexIdentifiers }));
