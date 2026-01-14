# Comprehensive TypeScript Migration Prompt for Claude Code

> **For Use With:** Claude Code (claude.ai/code) + Ralph Wiggum Plugin  
> **Migration Scope:** Sharetribe Web Template - Complete JS → TS conversion  
> **Approach:** Granular, file-by-file, test-preserving incremental migration

---

## 🎯 Mission Statement

Migrate the Sharetribe Web Template from JavaScript to TypeScript in **granular, file-by-file
increments**. Each file conversion must preserve **exact runtime behavior** and pass **all existing
tests without modification**. Tests are the **single source of truth** for correct behavior.

## 📋 Project Context

### Application Overview

- **Framework**: Create React App (CRA) with custom configuration
- **Architecture**: React 18 + Redux (duck pattern) + Express SSR
- **Key Dependencies**:
  - UI: React Final Form, React Intl, Loadable Components
  - Backend: Express.js, Passport.js, Sharetribe Flex SDK
  - Routing: React Router v5
  - Styling: CSS Modules + PostCSS

### Test Infrastructure

- **Client Tests**: Jest + React Testing Library (`yarn test`)
- **Server Tests**: Jest for Node.js (`yarn run test-server`)
- **Test Count**: 61+ test files (see `src/**/*.test.js`)
- **Test Pattern**: Snapshot tests + behavior tests
- **Test Files Location**: Co-located with components/containers

### Critical SDK Migration

**MUST USE**: `@vansite/ts-sharetribe-flex-sdk` (v1.0.33+)  
**REPLACE**: `sharetribe-flex-sdk` (untyped)

This TypeScript SDK provides:

- Complete type definitions for all Sharetribe entities
- Unified SDK (no separate Node/Browser builds)
- Full browser + Node.js compatibility
- Proper TypeScript support for all API operations

---

## ⚙️ TypeScript Setup (Pre-Migration)

### 1. Initialize TypeScript Configuration

Create `tsconfig.json` in project root:

```json
{
  "compilerOptions": {
    "target": "es2015",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": false,
    "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": true,
    "noImplicitAny": true,
    "noImplicitThis": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictPropertyInitialization": true,
    "module": "esnext",
    "moduleResolution": "node",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "downlevelIteration": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@/components/*": ["src/components/*"],
      "@/containers/*": ["src/containers/*"],
      "@/util/*": ["src/util/*"],
      "@/ducks/*": ["src/ducks/*"],
      "@/config/*": ["src/config/*"],
      "@/routing/*": ["src/routing/*"]
    }
  },
  "include": ["src", "src/types"],
  "exclude": ["node_modules", "build"],
  "typeRoots": ["./node_modules/@types", "./src/types"],
  "plugins": [
    {
      "transform": "typescript-loadable-components-plugin"
    }
  ]
}
```

### 2. Install TypeScript Dependencies

```bash
yarn add -D typescript@^4.9.5 \
  @types/jest@^30.0.0 \
  @types/node@^24.7.0 \
  @types/react@^18.3.26 \
  @types/react-dom@^18.3.7 \
  @types/react-router-dom@^5.3.3 \
  @types/lodash@^4.17.20 \
  @typescript-eslint/eslint-plugin@^5.62.0 \
  @typescript-eslint/parser@^5.62.0 \
  typescript-loadable-components-plugin@^1.0.3
```

### 3. Update package.json Scripts

Add linting commands:

```json
{
  "scripts": {
    "lint": "eslint .",
    "lint:fix": "eslint . --fix"
  }
}
```

### 4. Configure ESLint for TypeScript

Update `eslintConfig` in `package.json`:

```json
{
  "eslintConfig": {
    "extends": ["react-app", "react-app/jest", "sharetribe"],
    "rules": {
      "@typescript-eslint/no-unused-vars": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-inferrable-types": "off",
      "@typescript-eslint/no-non-null-assertion": "warn",
      "@typescript-eslint/consistent-type-imports": "warn",
      "@typescript-eslint/no-empty-function": "warn",
      "react-hooks/exhaustive-deps": "warn"
    },
    "overrides": [
      {
        "files": ["**/*.ts", "**/*.tsx"],
        "parser": "@typescript-eslint/parser",
        "parserOptions": {
          "ecmaVersion": 2020,
          "sourceType": "module",
          "ecmaFeatures": { "jsx": true }
        },
        "plugins": ["@typescript-eslint"],
        "rules": {
          "@typescript-eslint/no-unused-vars": "warn",
          "@typescript-eslint/no-explicit-any": "warn",
          "@typescript-eslint/explicit-function-return-type": "off",
          "@typescript-eslint/explicit-module-boundary-types": "off",
          "@typescript-eslint/no-empty-function": "warn",
          "@typescript-eslint/no-inferrable-types": "off"
        }
      }
    ]
  }
}
```

### 5. Update Jest Configuration

Add path mappings to `package.json`:

```json
{
  "jest": {
    "moduleNameMapper": {
      "axios": "axios/dist/node/axios.cjs",
      "^@/(.*)$": "<rootDir>/src/$1",
      "^@/components/(.*)$": "<rootDir>/src/components/$1",
      "^@/containers/(.*)$": "<rootDir>/src/containers/$1",
      "^@/util/(.*)$": "<rootDir>/src/util/$1",
      "^@/ducks/(.*)$": "<rootDir>/src/ducks/$1",
      "^@/config/(.*)$": "<rootDir>/src/config/$1",
      "^@/routing/(.*)$": "<rootDir>/src/routing/$1"
    }
  }
}
```

---

## 🔄 Migration Workflow (File-by-File)

### Phase 1: Baseline Verification

**Before touching ANY code:**

1. **Verify All Tests Pass**:

   ```bash
   yarn test --watchAll=false
   yarn run test-server
   ```

   ✅ All tests MUST be green before proceeding

2. **Ensure Dev Server Runs**:
   ```bash
   yarn dev
   # Visit http://localhost:3000 - confirm no errors
   ```

### Phase 2: Granular Migration Loop

**For EACH file** (one at a time):

#### Step 1: Select Target File

- Start with **leaf dependencies** (no internal imports)
- Prefer utility files, then components, then containers
- Check `git status` - work on unmodified files only

#### Step 2: Run Unit Tests (Pre-Migration)

```bash
# For a specific file/component
yarn test ListingCard --watchAll=false
```

✅ **Requirement**: All tests for this file MUST pass

#### Step 3: Convert File to TypeScript

##### A. SDK Migration (if applicable)

**Before**:

```javascript
import { types as sdkTypes } from './sdkLoader';
const { Money, UUID, LatLng } = sdkTypes;
```

**After**:

```typescript
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
const { Money, UUID, LatLng } = sdkTypes;
```

**Before** (Transit):

```javascript
import { transit } from './sdkLoader';
```

**After**:

```typescript
import { transit } from '@vansite/ts-sharetribe-flex-sdk';
```

**Before** (TokenStore):

```javascript
const sharetribeSdk = require('sharetribe-flex-sdk');
const store = sharetribeSdk.tokenStore.memoryStore();
```

**After**:

```typescript
import { TokenStore } from '@vansite/ts-sharetribe-flex-sdk';
const store = new TokenStore.MemoryStore();
```

##### B. Use SDK Types for Entities

**CRITICAL**: Import ALL marketplace entity types from the SDK:

```typescript
import type {
  Listing,
  User,
  CurrentUser,
  Transaction,
  Booking,
  Review,
  Message,
  LatLng,
  LatLngBounds,
  Money,
  UUID,
} from "@vansite/ts-sharetribe-flex-sdk";
```

**❌ NEVER create custom entity types**:

```typescript
// WRONG - Don't do this
interface CustomUser {
  id: string;
  // ...
}
```

##### C. File Extension Rules

- React components: `.js` → `.tsx`
- Utilities, ducks, config: `.js` → `.ts`
- Test files: Keep as `.js` (DO NOT modify tests)
- Update imports in other files: `./Component` → `./Component` (extensions optional in imports)

##### D. Type Annotations

- **Add explicit types for**:

  - React component props (use `interface` or `type`)
  - Function parameters and return types
  - Redux action types and state shapes
  - Form values and validation functions

- **Minimal typing approach**:
  - Let TypeScript infer types where obvious
  - Use SDK types directly (don't re-declare)
  - Avoid `any` unless absolutely necessary (use `unknown` instead)

##### E. Preserve Exact Behavior

- **Same logic**: No algorithmic changes
- **Same exports**: Maintain all named/default exports
- **Same props**: Keep all component props (make optional if needed)
- **Same side effects**: Preserve all hooks, lifecycle, event handlers
- **Same comments**: Retain JSDoc, inline comments

#### Step 4: Fix TypeScript Errors

```bash
yarn lint
```

Address compilation errors:

- Missing type annotations
- Import path issues
- Type mismatches
- Null/undefined handling

#### Step 5: Run Unit Tests (Post-Migration)

```bash
yarn test ListingCard --watchAll=false
```

**✅ SUCCESS CRITERIA**:

- All tests for this file pass
- **Zero test modifications** (tests are source of truth)
- No new warnings/errors
- Snapshot tests match (if applicable)

**❌ If tests fail**:

- Revert the TypeScript changes
- Analyze the failure
- Fix the TypeScript code (NOT the tests)
- Repeat Step 5

#### Step 6: Run Full Test Suite

```bash
yarn test --watchAll=false
yarn run test-server
```

✅ **Requirement**: All project tests still pass

#### Step 7: Verify Build

```bash
yarn build
```

✅ **Requirement**: Build succeeds without errors

#### Step 8: Commit

```bash
git add .
git commit -m "chore(ts): migrate [ComponentName] to TypeScript

- Convert [path/to/file.js] to TypeScript
- Use @vansite/ts-sharetribe-flex-sdk types
- All tests passing (no modifications)"
```

### Phase 3: Repeat Until Complete

- Continue file-by-file migration
- Track progress in a checklist
- Prioritize files by dependency order (leaves first)

---

## 🚨 Edge Cases & Bottlenecks

### 1. Circular Dependencies

**Problem**: Components importing from `@/components/index.ts` causing circular refs

**Solution**:

- Components should use **relative imports** for sibling components
- Only external files should import from barrel exports
- Example:

  ```typescript
  // ✅ Inside src/components/Button/Button.tsx
  import { Icon } from '../Icon/Icon';

  // ❌ Don't do this
  import { Icon } from '@/components';
  ```

### 2. Path Alias Issues

**Problem**: Barrel exports causing import resolution issues

**Solution**:

- Configure path aliases in `tsconfig.json` (see setup above)
- Run `yarn lint` to catch unresolved imports
- Fix with explicit paths or relative imports

### 3. SDK Type Imports

**Problem**: Inconsistent SDK type imports

**Solution**:

- Always use `import type` for type-only imports:
  ```typescript
  import type { Listing, User } from "@vansite/ts-sharetribe-flex-sdk";
  ```
- Never import from old `sdkLoader` files

### 4. Redux Duck Typing

**Problem**: Action creators and reducers need proper types

**Solution**:

- Define action types with union types:
  ```typescript
  type Action =
    | { type: 'FETCH_SUCCESS'; payload: Listing[] }
    | { type: 'FETCH_ERROR'; error: Error };
  ```
- Type Redux state explicitly:
  ```typescript
  interface UserState {
    currentUser: CurrentUser | null;
    isLoading: boolean;
  }
  ```

### 5. Final Form Types

**Problem**: Form values need explicit typing

**Solution**:

- Create interfaces for form values:

  ```typescript
  interface LoginFormValues {
    email: string;
    password: string;
  }

  const onSubmit = (values: LoginFormValues) => {
    // ...
  };
  ```

### 6. Snapshot Tests

**Problem**: Snapshots may break due to minor type changes

**Solution**:

- **Never modify snapshot test files**
- If snapshot fails, ensure TypeScript component output is **identical**
- Update snapshots only if absolutely unavoidable (`yarn test -u`)

### 7. Unknown Module Declarations

**Problem**: Third-party modules without types

**Solution**:

- Create `src/types/index.d.ts`:
  ```typescript
  declare module 'some-untyped-package' {
    export function someFunction(arg: any): void;
  }
  ```

### 8. Express Server Typing

**Problem**: Server files need Node types

**Solution**:

- Use `@types/express`, `@types/passport` etc.
- Import Request/Response types:
  ```typescript
  import type { Request, Response, NextFunction } from "express";
  ```

---

## 🤖 Ralph Wiggum Configuration

### Autonomous Iteration Setup

Use the Ralph Wiggum plugin to enable autonomous task completion:

#### Command Template

```bash
/ralph-loop "Execute the TypeScript migration workflow for [ComponentName]:

1. Verify baseline: run 'yarn test [ComponentName] --watchAll=false' → must pass
2. Convert [path/to/file.js] to TypeScript following migration guidelines
3. Fix all TypeScript compilation errors: run 'yarn lint'
4. Verify tests pass: run 'yarn test [ComponentName] --watchAll=false'
5. Run full test suite: 'yarn test --watchAll=false'
6. Verify build: 'yarn build'
7. Commit changes with message format

STOP when:
- All tests pass
- Build succeeds
- Changes committed

Re-iterate if:
- Tests fail (fix TypeScript code, NOT tests)
- Build fails (fix types)
- Lint errors exist (fix types)
" \
--max-iterations 10 \
--completion-promise "✅ Migration complete: All tests passing, build successful, changes committed"
```

#### Completion Criteria

The Ralph Wiggum loop should terminate when:

- ✅ `yarn test [ComponentName] --watchAll=false` exits with code 0
- ✅ `yarn test --watchAll=false` exits with code 0
- ✅ `yarn build` exits with code 0
- ✅ Git shows a new commit with the migration

#### Safety Limits

- **Max iterations**: 10 per file (prevents infinite loops)
- **Completion promise**: Look for success confirmation in output
- **Self-correction**: Ralph Wiggum will re-run tests and fix issues autonomously

---

## 🛡️ Quality Gates

### Pre-Commit Checklist (Per File)

- [ ] TypeScript compilation: `yarn lint` - no errors
- [ ] Unit tests: `yarn test [File] --watchAll=false` - all pass
- [ ] Full test suite: `yarn test --watchAll=false` - all pass
- [ ] Build: `yarn build` - succeeds
- [ ] No test files modified
- [ ] Uses `@vansite/ts-sharetribe-flex-sdk` for SDK types
- [ ] No `any` types (use SDK types or `unknown`)
- [ ] Behavior identical to JavaScript version

### Project-Wide Verification (End of Migration)

```bash
# All tests pass
yarn test --watchAll=false
yarn run test-server

# Build succeeds
yarn build

# Dev server runs
yarn dev
# Visit http://localhost:3000 - no errors

# Lint clean
yarn lint
```

---

## 📚 Quick Reference

### File Conversion Patterns

#### React Component

```typescript
// Before: Button.js
import React from 'react';
import classNames from 'classnames';

const Button = ({ children, className, onClick, disabled }) => {
  const classes = classNames('btn', className);
  return (
    <button className={classes} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
};

export default Button;
```

```typescript
// After: Button.tsx
import React from 'react';
import classNames from 'classnames';

interface ButtonProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}

const Button: React.FC<ButtonProps> = ({ children, className, onClick, disabled }) => {
  const classes = classNames('btn', className);
  return (
    <button className={classes} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
};

export default Button;
```

#### Redux Duck

```typescript
// Before: user.duck.js
const initialState = { currentUser: null };

export const userReducer = (state = initialState, action) => {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, currentUser: action.payload };
    default:
      return state;
  }
};
```

```typescript
// After: user.duck.ts
import type { CurrentUser } from "@vansite/ts-sharetribe-flex-sdk";

interface UserState {
  currentUser: CurrentUser | null;
}

type UserAction =
  | { type: "SET_USER"; payload: CurrentUser }
  | { type: "CLEAR_USER" };

const initialState: UserState = { currentUser: null };

export const userReducer = (
  state = initialState,
  action: UserAction
): UserState => {
  switch (action.type) {
    case "SET_USER":
      return { ...state, currentUser: action.payload };
    case "CLEAR_USER":
      return { ...state, currentUser: null };
    default:
      return state;
  }
};
```

#### Utility Function

```typescript
// Before: formatPrice.js
export const formatPrice = (amount, currency) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
  }).format(amount);
};
```

```typescript
// After: formatPrice.ts
export const formatPrice = (amount: number, currency?: string): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
  }).format(amount);
};
```

---

## 🎯 Success Metrics

- ✅ **Zero test modifications** throughout migration
- ✅ **100% test pass rate** at every commit
- ✅ **Clean builds** - no TypeScript errors
- ✅ **No `any` types** (except critical edge cases)
- ✅ **All SDK types** from `@vansite/ts-sharetribe-flex-sdk`
- ✅ **Identical runtime behavior** to JavaScript version

---

## 📞 Support & References

### Key Files to Reference

- Original migration knowledge: `web-template-ts-old/CLAUDE.md`
- Migration rules: `web-template-ts-old/.cursor/rules/migration.mdc`
- Package config: `web-template-ts-old/package.json`
- TypeScript config: `web-template-ts-old/tsconfig.json`

### Test Example

- Sample test file: `src/components/ListingCard/ListingCard.test.js`
- Test pattern: Snapshot + behavior tests
- Test helpers: `src/util/testHelpers.tsx`

### Ralph Wiggum Resources

- Plugin GitHub: [github.com/ghuntley/ralph-wiggum](https://github.com/ghuntley/ralph-wiggum)
- Usage guide: Run `/ralph-loop --help` in Claude Code
- Completion patterns: Use `--completion-promise` for deterministic exit conditions

---

## 🚀 Getting Started

1. **Setup TypeScript**: Follow "TypeScript Setup (Pre-Migration)" section
2. **Verify Baseline**: Run all tests, confirm dev server works
3. **Start Migration**: Pick first leaf file (e.g., utility function)
4. **Use Ralph Wiggum**: Automate each file migration with autonomous iteration
5. **Iterate**: One file at a time, verify tests, commit
6. **Track Progress**: Maintain a checklist of migrated files

---

**Remember**: Tests are immutable. The TypeScript code must conform to the tests, not the other way
around. If tests fail, the TypeScript implementation is wrong.

**Remember**: Always use best suite of tools available to you. i.e. typescript-lsp and others.

---

_Generated: 2026-01-10 | For: web-template-ts-new migration | Author: Eugene D_
