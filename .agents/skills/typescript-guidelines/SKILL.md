---
name: typescript-guidelines
description: Enforces TypeScript syntax, typing rules, patterns, security protocols, and testing styles.
triggers: ["TypeScript 규칙", "타입스크립트", "코딩 컨벤션", "TS Rules"]
---

# TypeScript Guidelines

Opinionated rules for writing and maintaining TypeScript application code. Follow these rules whenever producing `.ts` or `.tsx` files in this workspace.

## Active Sub-Rules

### 1. [Coding Style & Typing](resources/coding-style.md)
Rules on interfaces vs alias usage, generic/unknown patterns (avoiding `any`), React props construction, and immutable variable transformations. Includes guidelines on try-catch async error handling.

### 2. [Patterns (React & TS)](resources/patterns.md)
Rules on building and managing generic components, conditional rendering boundaries without messy `&&` logical chains, and context hooks patterns.

### 3. [Hooks Constraints](resources/hooks.md)
Guidelines on proper hook design: separating concerns between View components and Logic hooks.

### 4. [Testing Principles](resources/testing.md)
Testing patterns focusing on behavioral interactions over implementation details.

### 5. [Security Specifics](resources/security.md)
Critical TS/JS implementation details ensuring XSS prevention and safe data-typing practices for HTML boundaries.

---

## Agent Enforcement Action
When modifying any TypeScript code in this workspace, **you MUST strictly adhere to these imported resources**. 
If you encounter violations of these rules in existing code you are editing, proactively repair the deviations.
