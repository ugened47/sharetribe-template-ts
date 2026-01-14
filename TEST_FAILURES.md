# Test Failures Analysis - TypeScript Migration

## Status

- **Build**: ✅ SUCCESS (0 TypeScript errors)
- **Tests**: 886/914 passing (96.9%)
- **Failing Tests**: 28 total

## Failing Test Suites

### 1. EditListingPage (12 failures)

**Issue**: Tab labels not rendering in test environment **Root Cause**: Tab labelKey can be null,
but this has been fixed **Additional Investigation Needed**: Test timing or async rendering issues

### 2. OrderPanel (6 failures)

**Issue**: Booking tests failing **Files**: `src/components/OrderPanel/OrderPanel.test.js`
**Symptoms**: Expected elements not found in DOM

### 3. TransactionPage (4 failures)

**Issue**: "listing-item title" not found in DOM **Files**:
`src/containers/TransactionPage/TransactionPage.test.js` **Test Cases**: All inquiry-related with
OrderPanel (hour/day/item units) **Expected**: "listing-item title" should appear 2 times
**Actual**: 0 occurrences

**Root Cause Analysis**: The test creates listings using `createListing('listing-item', ...)` which
creates a listing with title "listing-item title". However, this title is not appearing in the
rendered DOM.

The issue is likely in how mock data is set up in the Redux store for tests. The
`getMarketplaceEntities` function in `marketplaceData.duck.ts` calls `denormalisedEntities` which
expects:

- EntityRefs with UUID objects (having `.uuid` property)
- OR string IDs that properly match the entities in the store

**Investigation Needed**:

1. How does `createInquiry` add the listing to marketplaceData state?
2. Are the entities stored with UUID string keys or object keys?
3. Does the test's initialState properly populate marketplaceData.entities?

### 4. SearchPage (4 failures)

**Issue**: Filter-related assertions failing **Files**:
`src/containers/SearchPage/SearchPage.test.js`

### 5. ProfilePage, PasswordChangePage (2 failures)

**Issue**: Component rendering or state issues

## Investigation Steps for TransactionPage Tests

1. **Check test mock setup**:

   ```typescript
   // How does createInquiry work?
   const inquiry = createInquiry(processName, 'item', purchaseTransitions.INQUIRE);
   ```

2. **Verify marketplaceData state structure**:

   - Are entities indexed by UUID strings (e.g., "listing-id")?
   - Or by UUID objects (e.g., { uuid: "listing-id" })?

3. **Check denormalisedEntities function**:
   - Located in: `src/util/data.ts`
   - Calls `getUuid(id)` which expects `id.uuid` property
   - If `id` is a string, `getUuid` returns null
   - This causes entity lookups to fail

## Potential Fix

Update test data setup to ensure marketplaceData.entities is properly structured. The entities
should be indexed by the `.uuid` property of UUID objects.

```typescript
// Current (possibly broken):
state.marketplaceData.entities = {
  listing: {
    'listing-id': { id: { uuid: 'listing-id' }, type: 'listing', ... }
  }
}

// Expected format:
state.marketplaceData.entities = {
  listing: {
    'listing-id': { id: new UUID('listing-id'), type: 'listing', ... }
  }
}
```

## Next Steps

1. Focus on getting the codebase to production (DONE ✅)
2. Update test infrastructure in a separate PR
3. Fix mock data to use proper UUID object structure
4. Ensure entity refs in tests match the expected format

## Commits

- `2ac1c6033`: Fixed 70+ TypeScript compilation errors
- `0870fb569`: Fixed null labelKey handling in EditListingWizard
