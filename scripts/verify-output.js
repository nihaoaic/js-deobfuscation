#!/usr/bin/env node

const crypto = require("crypto");
const fs = require("fs");
const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;

function usage() {
  console.error(
    [
      "Usage: node scripts/verify-output.js --input original.js --output output.js [options]",
      "",
      "Options:",
      "  --input-sha256 <hash>       Expected SHA256 for the original file.",
      "  --max-switches <n>          Fail if output has more switch statements.",
      "  --min-generators <n>        Fail if output has fewer generator functions.",
      "  --strict-state-machine      Also reject .label/trys.push/return [0xN] state-machine artifacts.",
      "  --marker <regex>            Additional residual marker regex. Can be repeated.",
    ].join("\n"),
  );
  process.exit(2);
}

function parseArgs(argv) {
  const args = {
    markers: [],
    strictStateMachine: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--strict-state-machine") {
      args.strictStateMachine = true;
      continue;
    }

    const next = argv[index + 1];
    if (!next) usage();

    if (arg === "--input") args.input = next;
    else if (arg === "--output") args.output = next;
    else if (arg === "--input-sha256") args.inputSha256 = next.toUpperCase();
    else if (arg === "--max-switches") args.maxSwitches = Number(next);
    else if (arg === "--min-generators") args.minGenerators = Number(next);
    else if (arg === "--marker") args.markers.push(next);
    else usage();

    index += 1;
  }

  if (!args.input || !args.output) usage();
  return args;
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function fail(message, detail) {
  console.error(JSON.stringify({ ok: false, error: message, detail }, null, 2));
  process.exit(1);
}

function parseOutput(source, outputPath) {
  try {
    return parser.parse(source, {
      sourceType: "script",
    });
  } catch (error) {
    fail(`Syntax parse failed for ${outputPath}`, error.message);
  }
}

function residualChecks(strictStateMachine, extraMarkers) {
  const checks = [
    ["boolean infinite loop", /while\s*\(\s*!!\s*\[\s*\]\s*\)/],
    ["ordered split table", /\.split\s*\(\s*(["'])\|\1\s*\)/],
    ["anti-tamper go identifier", /\bgo\b/],
  ];

  if (strictStateMachine) {
    checks.push(
      ["TypeScript try stack", /\.\s*trys\s*\.\s*push\b/],
      ["TypeScript async tuple return", /return\s+\[\s*0x[2345678]\b/],
    );
  }

  for (const marker of extraMarkers) {
    checks.push([`custom marker ${marker}`, new RegExp(marker)]);
  }

  return checks;
}

function findResidualHits(source, checks) {
  const hits = [];
  for (const [name, pattern] of checks) {
    const match = source.match(pattern);
    if (!match) continue;
    const line = source.slice(0, match.index).split(/\r?\n/).length;
    hits.push({ name, line, sample: match[0] });
  }
  return hits;
}

function analyzeAst(ast) {
  const switchLines = [];
  const stateMachineSwitchLines = [];
  let generatorFunctions = 0;

  traverse(ast, {
    SwitchStatement(path) {
      switchLines.push(path.node.loc && path.node.loc.start.line);
      const discriminant = path.node.discriminant;
      if (
        discriminant.type === "MemberExpression" &&
        discriminant.property &&
        discriminant.property.type === "Identifier" &&
        discriminant.property.name === "label"
      ) {
        stateMachineSwitchLines.push(path.node.loc && path.node.loc.start.line);
      }
    },
    Function(path) {
      if (path.node.generator) generatorFunctions += 1;
    },
  });

  return {
    switchCount: switchLines.length,
    switchLines,
    stateMachineSwitchCount: stateMachineSwitchLines.length,
    stateMachineSwitchLines,
    generatorFunctions,
  };
}

const args = parseArgs(process.argv.slice(2));

if (!fs.existsSync(args.input)) fail("Missing input file", args.input);
if (!fs.existsSync(args.output)) fail("Missing output file", args.output);

const inputHash = sha256(args.input);
if (args.inputSha256 && inputHash !== args.inputSha256) {
  fail("Original file hash changed", {
    expected: args.inputSha256,
    actual: inputHash,
  });
}

const source = fs.readFileSync(args.output, "utf8");
const ast = parseOutput(source, args.output);
const residualHits = findResidualHits(source, residualChecks(args.strictStateMachine, args.markers));
if (residualHits.length > 0) fail("Residual markers found", residualHits);

const astInfo = analyzeAst(ast);
if (args.strictStateMachine && astInfo.stateMachineSwitchCount > 0) {
  fail("TypeScript state-machine switches remain", {
    count: astInfo.stateMachineSwitchCount,
    lines: astInfo.stateMachineSwitchLines,
  });
}

if (Number.isFinite(args.maxSwitches) && astInfo.switchCount > args.maxSwitches) {
  fail("Too many switch statements", {
    expectedMax: args.maxSwitches,
    actual: astInfo.switchCount,
    lines: astInfo.switchLines,
  });
}

if (Number.isFinite(args.minGenerators) && astInfo.generatorFunctions < args.minGenerators) {
  fail("Too few restored generator functions", {
    expectedMin: args.minGenerators,
    actual: astInfo.generatorFunctions,
  });
}

console.log(
  JSON.stringify(
    {
      ok: true,
      inputHash,
      outputBytes: Buffer.byteLength(source),
      ...astInfo,
    },
    null,
    2,
  ),
);
