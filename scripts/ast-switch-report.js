#!/usr/bin/env node

const fs = require("fs");
const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;
const generate = require("@babel/generator").default;

function usage() {
  console.error("Usage: node scripts/ast-switch-report.js <file.js>");
  process.exit(2);
}

const filePath = process.argv[2];
if (!filePath) usage();

const source = fs.readFileSync(filePath, "utf8");
const ast = parser.parse(source, {
  sourceType: "script",
  errorRecovery: true,
});

let count = 0;
traverse(ast, {
  SwitchStatement(path) {
    count += 1;
    const node = path.node;
    const discriminant = generate(node.discriminant, { compact: true, comments: false }).code;
    const labels = node.cases
      .map((switchCase) =>
        switchCase.test ? generate(switchCase.test, { compact: true, comments: false }).code : "default",
      )
      .join(",");

    console.log(
      JSON.stringify({
        index: count,
        line: node.loc && node.loc.start.line,
        discriminant,
        cases: labels,
        parent: path.parentPath && path.parentPath.node.type,
      }),
    );
  },
});

console.log(JSON.stringify({ switchCount: count }));
