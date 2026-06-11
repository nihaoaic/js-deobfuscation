# Verification Checklist

## Static

- Syntax-check output with `node --check`.
- Search for residual decoder scaffolding: `_0x`, `az`, `B(`, `go`, string table arrays, `while (!![])`, `split('|')`.
- Confirm decoded strings are readable and no required runtime decoder remains.
- Confirm no undefined variables were introduced by deleting decoder aliases.
- Confirm original file is not overwritten.

## Behavioral

- Identify side effects: storage keys, cookies, URL params, network hooks, redirects, global monkey patches.
- Compare these surfaces before and after deobfuscation.
- For pure functions, build a small harness with fixed inputs and compare original extracted function output to restored function output.
- For browser code, use stubs for `window`, `document`, `localStorage`, `fetch`, `XMLHttpRequest`, `location`, and timers.

## Risk Review

- Flag any remaining dynamic execution: `eval`, `new Function`, `constructor(...)`.
- Flag intentional monkey patches, especially `Math.random`, `JSON.stringify`, `fetch`, and `XMLHttpRequest`.
- If the code is a WAF/challenge script, note that exact behavior can depend on browser stack traces and native function strings.

