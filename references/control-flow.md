# Control Flow Restoration

Use this reference when a JavaScript deobfuscation task involves `switch`, state labels, or compiler-generated control flow.

## Switch Classification

Classify every `SwitchStatement` before rewriting it.

- Ordered flattening: look for `split('|')`, an index variable, `while (true)` or `while (!![])`, and `switch(order[index++])`. This is usually an obfuscator control-flow flattening pattern and can be linearized in declared order.
- Simple value branch: enum/config branches with literal cases and no fallthrough can often become `if` chains or conditional expressions.
- TypeScript `__generator` helper dispatcher: a switch inside a helper loop that handles opcodes such as `0`, `1`, `4`, `5`, `7`, `6`, and `2`. Treat it as runtime support code; usually keep it.
- TypeScript async/generator state machine: switches on `state.label`, calls `state.sent()`, pushes `state.trys`, and returns tuples like `[4, expr]`, `[2, expr]`, `[3, label]`. These are compiler output, not necessarily obfuscator output.
- Unknown dynamic switch: computed discriminants, fallthrough, nested jumps, exception edges, or runtime-built case values. Do not rewrite until behavior is understood.

## Safe Rewrites

- Convert ordered flattening only after verifying the order table and ensuring each case has a terminating `continue`/`break` shape.
- Convert simple literal switches only when grouped fallthrough cases are preserved and default behavior is explicit.
- Convert linear TypeScript state machines when the sequence is mechanically clear:
  - `[4, expr]` maps to `yield expr`.
  - `[2, expr]` maps to `return expr`.
  - `state.sent()` after a pending yield maps to the value produced by that yield.
- Convert complex TypeScript state machines only with a targeted transform or manual reconstruction that preserves `try/catch`, `throw`, jumps, loops, and early returns.

## Skip Conditions

Skip or leave the switch intact when any of these are true:

- The switch is part of a runtime helper such as TypeScript `__generator`.
- The state machine has unclassified fallthrough.
- Jump tuples such as `[3, label]` cannot be mapped to structured control flow.
- Exception ranges in `trys.push` do not map cleanly to `try/catch/finally`.
- There are no semantic tests and the rewrite would be cosmetic rather than necessary.

## Review Checklist

- Report switch count before and after restoration.
- Record remaining switch lines and explain why each remains.
- Search for `.label`, `trys.push`, `return [4`, `return [2`, and `return [3` after state-machine restoration.
- Keep helper switches if removing them would require replacing compiler runtime behavior.
