---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---
# TypeScript/JavaScript Security

> This file extends [common/security.md](../common/security.md) with TypeScript/JavaScript specific content.

## Secret Management

```typescript
// NEVER: Hardcoded secrets
const apiKey = "sk-proj-xxxxx"

// NEVER: Direct process.env usage in business logic
const apiKey = process.env.OPENAI_API_KEY

// ALWAYS: Extract environment configurations via unifiedConfig (as mandated by backend-dev-guidelines)
import { unifiedConfig } from '../config/unifiedConfig';

const apiKey = unifiedConfig.get('openaiApiKey');
```

## Agent Support

- Use **security-reviewer** skill for comprehensive security audits
