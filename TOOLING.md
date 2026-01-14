# TypeScript Migration - Additional Tooling & Resources

This document supplements the main [MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md) with recommended MCP
servers, Claude Code skills, and additional tooling for the migration.

---

## 🔧 Recommended MCP Servers

### 1. **sequential-thinking** (Already Available)

**Purpose**: Complex problem-solving with chain-of-thought reasoning

**Use Cases**:

- Analyzing circular dependency issues
- Planning complex refactoring strategies
- Debugging type inference problems
- Breaking down large components into migration steps

**Example**:

```
Use sequential-thinking to analyze the dependency tree for src/components
and determine the optimal migration order to avoid circular dependencies.
```

### 2. **context7** (Already Available)

**Purpose**: Access documentation for TypeScript, React, and related libraries

**Use Cases**:

- Looking up TypeScript best practices
- React 18 + TypeScript patterns
- Redux TypeScript integration
- React Final Form type definitions

**Example**:

```
Query context7 for "React Final Form TypeScript form validation patterns"
```

### 3. **github-mcp-server** (Already Available)

**Purpose**: GitHub operations and repository management

**Use Cases**:

- Creating migration progress issues
- Reviewing PR diffs
- Searching code patterns across the repository
- Managing migration branches

**Example**:

```
Use github-mcp-server to search for all files importing from 'sdkLoader'
to create a migration checklist.
```

---

## 🤖 Claude Code Skills to Leverage

### Built-in Skills You Should Use

1. **File Editing**

   - Parallel file updates with proper type safety
   - Automated import path corrections
   - Bulk find-and-replace for SDK migrations

2. **Terminal Integration**

   - Watch mode for tests during migration
   - Automated test re-runs after each file
   - Build verification loops

3. **Git Integration**

   - Atomic commits per file migration
   - Branch management for experimental approaches
   - Revert capabilities if tests fail

4. **Linting & Type Checking**
   - Real-time TypeScript error feedback
   - ESLint integration for immediate warnings
   - Auto-fix for simple type issues

---

## 🎯 Migration Workflow Integration

### Recommended Claude Code + Ralph Wiggum Workflow

#### 1. **Setup Phase** (Manual)

```bash
cd web-template-ts-new
yarn install
# Verify baseline
yarn test --watchAll=false
```

#### 2. **Per-File Migration** (Automated with Ralph Wiggum)

```bash
# Example for a specific component
/ralph-loop "Migrate src/util/formatPrice.js to TypeScript:

1. Read src/util/formatPrice.js
2. Verify tests pass: yarn test formatPrice --watchAll=false
3. Convert to src/util/formatPrice.ts with proper types
4. Update any imports in other files
5. Run yarn lint - fix all TypeScript errors
6. Verify tests pass: yarn test formatPrice --watchAll=false
7. Verify full suite: yarn test --watchAll=false
8. Commit: git add . && git commit -m 'chore(ts): migrate formatPrice to TypeScript'

STOP when: Tests pass, build succeeds, commit created
" \
--max-iterations 8 \
--completion-promise "✅ formatPrice migration complete"
```

#### 3. **Batch Migration** (For related files)

```bash
# Example for utilities directory
/ralph-loop "Migrate all utility files in src/util/:

For each .js file in src/util/:
1. Check if file has tests
2. Run specific tests
3. Convert to TypeScript
4. Fix type errors
5. Verify tests pass
6. Commit individually

Work through files in dependency order (no imports first).

STOP when: All util files are .ts/.tsx and all tests pass
" \
--max-iterations 50 \
--completion-promise "✅ All utility files migrated"
```

---

## 📊 Migration Tracking

### Progress Checklist Template

Create a `MIGRATION_PROGRESS.md` file to track:

```markdown
# TypeScript Migration Progress

## Phase 1: Utilities (/src/util)

- [ ] formatPrice.js → formatPrice.ts
- [ ] formatDate.js → formatDate.ts
- [ ] validators.js → validators.ts
- [ ] currency.js → currency.ts ...

## Phase 2: Components (/src/components)

### Leaf Components (no internal dependencies)

- [ ] Icon/Icon.js → Icon.tsx
- [ ] Button/Button.js → Button.tsx ...

### Complex Components

- [ ] ListingCard/ListingCard.js → ListingCard.tsx ...

## Phase 3: Containers (/src/containers)

...

## Phase 4: Redux Ducks (/src/ducks)

...

## Phase 5: Server (/server)

...

## Statistics

- Total files: ~XXX
- Migrated: 0
- Remaining: ~XXX
- Tests passing: ✅ All
```

---

## 🛠️ Helper Scripts

### 1. **Find Migration Candidates**

```bash
# Create scripts/find-migration-targets.sh
#!/bin/bash

# Find all .js files (excluding tests, node_modules, build)
echo "=== JavaScript files remaining ==="
find src -name "*.js" ! -name "*.test.js" ! -path "*/node_modules/*" ! -path "*/build/*" | wc -l

echo ""
echo "=== TypeScript files migrated ==="
find src -name "*.ts" -o -name "*.tsx" | grep -v ".test" | wc -l

echo ""
echo "=== Next candidates (leaf files) ==="
# Files with no internal imports (simplified check)
for file in $(find src/util -name "*.js" ! -name "*.test.js"); do
  imports=$(grep -c "from '@/" "$file" || echo 0)
  if [ "$imports" -eq 0 ]; then
    echo "$file"
  fi
done
```

### 2. **Test Specific File**

```bash
# Create scripts/test-file.sh
#!/bin/bash
FILE_NAME=$1

if [ -z "$FILE_NAME" ]; then
  echo "Usage: ./scripts/test-file.sh ComponentName"
  exit 1
fi

echo "Running tests for: $FILE_NAME"
yarn test "$FILE_NAME" --watchAll=false
```

### 3. **Verify Build After Migration**

```bash
# Create scripts/verify-migration.sh
#!/bin/bash

echo "🔍 Running TypeScript compiler..."
yarn lint

echo ""
echo "🧪 Running all tests..."
yarn test --watchAll=false
yarn run test-server

echo ""
echo "📦 Building project..."
yarn build

echo ""
echo "✅ Verification complete!"
```

---

## 💡 Tips for Claude Code Usage

### 1. **File Selection Strategy**

Always ask Claude Code to:

```
Find all utility files in src/util/ that have no internal dependencies
(no imports from @/). List them in order of simplest to most complex.
```

### 2. **Type Inference Hints**

When stuck on complex types:

```
Use sequential-thinking to analyze the data flow in [ComponentName]
and determine the proper TypeScript types for props and state.
```

### 3. **Bulk SDK Updates**

For SDK migrations:

```
Search the entire codebase for 'sdkLoader' imports and create a list.
Then migrate each file one at a time to use @vansite/ts-sharetribe-flex-sdk.
```

### 4. **Test Watching**

During migration:

```
Run yarn test --watch in a separate terminal and keep it running.
After each file migration, check the test output immediately.
```

---

## 🔄 Ralph Wiggum Best Practices

### Completion Promises

Use specific, testable completion criteria:

✅ **Good**:

- `"All tests passing (exit code 0)"`
- `"Git log shows new commit with message containing 'Button'"`
- `"yarn build exits successfully"`

❌ **Bad**:

- `"Migration complete"`
- `"Everything works"`
- `"Done"`

### Max Iterations

Set appropriate limits based on complexity:

- **Simple utility**: `--max-iterations 5`
- **Component**: `--max-iterations 10`
- **Container/Redux**: `--max-iterations 15`
- **Batch operation**: `--max-iterations 50`

### Error Handling

Include self-correction instructions:

```
If tests fail:
1. Read the test output
2. Identify the specific failure
3. Fix the TypeScript code (NOT the test)
4. Re-run tests
5. Repeat until passing
```

---

## 📝 Additional Resources

### TypeScript + React Patterns

- Use context7 to query: `/TypeScript/React`
- Use context7 to query: `/React/hooks/TypeScript`

### TypeScript + Redux

- Use context7 to query: `/Redux/TypeScript`
- Use context7 to query: `/Redux/toolkit`

### Create React App + TypeScript

- Use context7 to query: `/create-react-app/TypeScript`

---

## 🎉 Next Steps

1. ✅ Copy MIGRATION_GUIDE.md to project ← **Done**
2. Create MIGRATION_PROGRESS.md checklist
3. Create helper scripts in scripts/ directory
4. Set up git branch for migration: `git checkout -b typescript-migration`
5. Verify baseline: run all tests and dev server
6. Start with first utility file using Ralph Wiggum
7. Iterate file-by-file, committing each success

---

**Ready to begin?** Start with the simplest utility files and let Ralph Wiggum handle the repetitive
workflow!
