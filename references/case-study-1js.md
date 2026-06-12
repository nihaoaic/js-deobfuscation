# Case Study: `1.js`

This case captured a stable pattern for heavily obfuscated browser JavaScript.

## Added Pipeline

- `deobfuscate.js` decoded `a1_0x1f24` calls in a sandboxed `vm`.
- It removed decoder scaffolding and decoder aliases.
- It folded literals and renamed stable runtime/polyfill bindings.
- It rewrote simple switches.
- It restored linear generator state machines.
- It restored manually classified TypeScript async state machines.

## Results

- Restored 3125 string decoder calls.
- Removed 310 decoder aliases.
- Rewrote 4 simple switches.
- Restored 8 linear generator state machines.
- Restored 8 manually classified TypeScript async state machines.
- Reduced switch count from 23 to 3.
- The 3 remaining switches were TypeScript `__generator` helper dispatchers.

## Verification Pattern

The project-local `verify.js` checked:

- Original `1.js` SHA256 did not change.
- `output.js` parsed successfully.
- Residual decoder and flattening markers were absent.
- `switchCount <= 3`.
- At least 16 generator functions remained after restoration.

## Lessons

- Decode strings and remove decoder scaffolding before structural restoration.
- Do not treat every switch as obfuscator flattening.
- Keep compiler runtime helper switches unless replacing the helper itself is necessary and tested.
- Use a verifier to make restoration repeatable and to prevent regressions.
