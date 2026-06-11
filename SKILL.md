---
name: js-deobfuscation
description: Safely deobfuscate JavaScript files and verify readable rewrites. Use when Codex needs to restore obfuscated JS logic, decode string tables, undo control-flow flattening, rename semantic variables, remove decoder scaffolding, or produce an `output.js` equivalent while preserving behavior.
---

# JS Deobfuscation

## Workflow

1. Preserve the original file. Write restored code to a new file such as `output.js`.
2. Inspect first, do not execute the whole payload. Record size, entry IIFE, string decoders, anti-tamper constants, browser globals, and network/storage hooks.
3. Extract only pure decoder pieces into a sandbox. Avoid running business logic until you understand side effects.
4. Decode strings before refactoring. Recover string arrays, rotation loops, custom base64 alphabets, XOR/PRNG masks, and decoder aliases.
5. Use AST tooling for structural work. Prefer Babel/Recast/Esprima over regex for expression folding, wrapper inlining, renaming, and dead-code removal.
6. Inline wrapper dictionaries. Replace patterns like `Y.add(a,b)` with direct operators only when the wrapper is a single return expression.
7. Remove decoder scaffolding after all references are gone. Verify no remaining dependency on `B`, `az`, `_0x...`, string arrays, or anti-tamper `go` variables.
8. Undo ordered switch flattening. Convert `split('|') + while(true) + switch(order[i++])` into statements in the declared order.
9. Rename in layers. First rename stable top-level concepts, then local variables only when behavior is clear.
10. Add concise comments to core logic only: storage, hashing, fingerprinting, URL signing, hooks, encryption/compression.

## Safety Rules

- Never run unknown browser malware/WAF scripts directly in Node or a real browser.
- If code must execute, stub dangerous globals and execute only extracted pure helpers in `vm`.
- Treat `eval`, `Function`, patched `Math.random`, `JSON.stringify`, `fetch`, `XMLHttpRequest`, `location`, storage, and cookie writes as side-effect boundaries.
- If an anti-tamper constant disagrees with arithmetic constraints, infer constants from many local expressions and verify with decoded strings.
- Time-limit decoder harnesses; add loop caps to string-table rotations.

## Fast Path

Use this sequence for obfuscator-style files:

1. Find decoder functions and string tables with `rg "function .*\\(|return \\[|_0x|split\\('\\|'\\)|while \\(!!\\[\\]\\)"`.
2. Derive numeric offsets by simplifying obvious constants such as `-790 + go -> 0`.
3. Reimplement the decoder as a pure function instead of invoking self-mutating decoder code.
4. Rotate the string table with a capped loop until the known initializer expression matches.
5. Replace all decoder calls and alias calls.
6. Parse with Babel, fold literal arithmetic and string concatenation, inline wrapper functions, remove unused decoder artifacts.
7. Format with Prettier.

## Verification

Follow `references/verification.md` before calling the task done.

Minimum checks:

- `node --check output.js`
- Search for residual obfuscation markers: `_0x`, decoder aliases, string tables, `while (!![])`, `split('|')`, `go`.
- Confirm original file is unchanged.
- Compare key side-effect surfaces before/after: hooks, storage keys, URL params, cookies, network requests, exported globals.
- For pure helper functions, run sample equivalence tests against the original extracted helper where safe.

