---
name: js-deobfuscation
description: Safely deobfuscate JavaScript files and verify readable rewrites. Use when Codex needs to restore obfuscated JS logic, decode string tables, undo control-flow flattening, classify switch/state-machine structures, rename semantic variables, remove decoder scaffolding, or produce an `output.js` equivalent while preserving behavior.
---

# JS Deobfuscation

## Workflow

1. Preserve the original file. Write restored code to a new file such as `output.js`.
2. Inspect first, do not execute the whole payload. Record size, entry IIFE, string decoders, anti-tamper constants, browser globals, and network/storage hooks.
3. Extract only pure decoder pieces into a sandbox. Avoid running business logic until you understand side effects.
4. Decode strings before refactoring. Recover string arrays, rotation loops, custom base64 alphabets, XOR/PRNG masks, and decoder aliases.
5. Use AST tooling for structural work. Prefer Babel/Recast/Esprima over regex for expression folding, wrapper inlining, renaming, and dead-code removal.
6. Inline wrapper dictionaries. Replace patterns like `Y.add(a,b)` with direct operators only when the wrapper is a single return expression.
7. Remove decoder scaffolding after all references are gone. Verify no remaining dependency on decoder functions, string arrays, rotation loops, or anti-tamper constants.
8. Classify every `SwitchStatement` before rewriting it. Read `references/control-flow.md` when `switch`, `.label`, `trys.push`, or tuple returns such as `[4, expr]` are present.
9. Rename in layers. First rename stable top-level concepts, then module-specific concepts, then local variables only when behavior is clear.
10. Make restoration repeatable. Put structural transforms in a script such as `deobfuscate.js`, not one-off manual edits to `output.js`.
11. Add a project-local verifier when correctness matters. The verifier should fail on original-file hash changes, syntax errors, residual obfuscation markers, and restoration regressions.
12. Add concise comments only around core logic that remains non-obvious: storage, hashing, fingerprinting, URL signing, hooks, encryption/compression, or challenge protocol boundaries.

## Safety Rules

- Never run unknown browser malware/WAF scripts directly in Node or a real browser.
- If code must execute, stub dangerous globals and execute only extracted pure helpers in `vm`.
- Treat `eval`, `Function`, patched `Math.random`, `JSON.stringify`, `fetch`, `XMLHttpRequest`, `location`, storage, and cookie writes as side-effect boundaries.
- If an anti-tamper constant disagrees with arithmetic constraints, infer constants from many local expressions and verify with decoded strings.
- Time-limit decoder harnesses; add loop caps to string-table rotations.
- Prefer conservative partial restoration over aggressive rewrites when semantic tests are unavailable. Do not remove a state machine just to reduce `switch` count.
- Keep the original artifact immutable. Use SHA256 or another explicit checksum when there is no Git repository.

## Fast Path

Use this sequence for obfuscator-style files:

1. Find decoder functions and string tables with `rg "function .*\\(|return \\[|_0x|split\\('\\|'\\)|while \\(!!\\[\\]\\)"`.
2. Derive numeric offsets by simplifying obvious constants such as `-790 + go -> 0`.
3. Reimplement the decoder as a pure function instead of invoking self-mutating decoder code.
4. Rotate the string table with a capped loop until the known initializer expression matches.
5. Replace all decoder calls and alias calls.
6. Parse with Babel, fold literal arithmetic and string concatenation, inline wrapper functions, remove unused decoder artifacts.
7. Run or adapt `scripts/ast-switch-report.js` to classify switch structures.
8. Restore only mechanically safe control flow. Use `references/control-flow.md` for switch/state-machine decisions.
9. Format with Prettier or the repository formatter.
10. Run syntax, residual-marker, hash, and AST-count verification.

## Bundled Scripts

- `scripts/ast-switch-report.js <file.js>`: print each `SwitchStatement` line, discriminant, case labels, and total count.
- `scripts/residual-marker-check.js <file.js> [--strict-state-machine] [--check-hex-identifiers]`: fail when common obfuscation markers remain. Strict mode checks `switch (*.label)`, `trys.push`, and tuple-return state-machine artifacts. Hex identifier checking is opt-in because partial renaming often leaves harmless `_0x...` locals.
- `scripts/verify-output.js --input original.js --output output.js [options]`: reusable verifier for original SHA256, syntax parse, residual markers, switch count, and generator count.

Example verifier command:

```bash
node scripts/verify-output.js --input 1.js --output output.js --input-sha256 <SHA256> --max-switches 3 --min-generators 16 --strict-state-machine --marker a1_0x1f24 --marker a1_0x1af6
```

## References

- `references/verification.md`: minimum static, behavioral, and risk checks before calling a rewrite complete.
- `references/control-flow.md`: switch classification, TypeScript helper/state-machine handling, skip conditions, and review checklist.
- `references/case-study-1js.md`: concrete project example showing a repeatable pipeline and verification pattern. Read only when a similar browser challenge script needs an example.

## Definition Of Done

- The original file is unchanged, preferably verified by SHA256.
- `output.js` parses and passes `node --check output.js` when possible.
- Residual decoder scaffolding and known obfuscation markers are either absent or explicitly explained.
- Switch/state-machine counts are measured before and after; any remaining switches are classified.
- Side-effect surfaces are compared: cookies, storage keys, URL params, network calls, redirects, globals, and monkey patches.
- Pure helper equivalence tests are added when safe sample inputs can be extracted.
- Regeneration and verification are repeatable with local scripts or documented commands.

## Self-Summary For Future Runs

- Start by preserving evidence: hash the original file, inspect with AST tools, and record findings before editing.
- Decode strings and remove scaffolding first; structural restoration is easier and safer after literals are readable.
- Treat `switch-case` reduction as a classification problem, not a blanket rewrite. Remove only patterns whose semantics are understood.
- When users prioritize correctness, prefer verifiable staged improvements over maximum cosmetic cleanup.
- Make every important transformation reproducible in code and prove it with a verifier before reporting success.
- Explain remaining structures plainly. A small number of compiler helper switches can be acceptable when removing them would risk changing runtime behavior.
