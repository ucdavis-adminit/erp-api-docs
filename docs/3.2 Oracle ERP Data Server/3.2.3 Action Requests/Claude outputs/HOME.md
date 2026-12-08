# Claude outputs

# Plan: fix SCM purchase requisition validation bugs

Repo: `graphql-data-server-erp` (branch `dev`). Read `CLAUDE.md` first and follow its conventions: aligned `key-spacing`, no `console`, and `npm test` runs eslint as well as unit tests.

## Ground rules

- Ask me for the Jira ticket number before you start, then create a branch `feature/INT-<n>-gql-requisition-validation-fixes` from `dev`. Don't commit or push until I ask.
- Work through the fixes in the order below. After each one, run `npm test -- src/datamodel/validators/scm` and keep it green before you move on.
- Every behavior fix gets a unit test in `src/datamodel/validators/scm/purchaseRequisitionValidator.test.js` that fails before the fix and passes after it. That file already mocks the datasources with `jest-when`. Extend the `mockedDataSources` object as needed (you'll need `ScmPurchasingCategory`, `ScmExpenditureType`, `ErpUser`, `ErpUserRole`, `ScmAgreement`, `ErpInstitutionLocation` and the PPM datasources for some tests).
- Fixes 4 and 5 also change shared code used by `invoicePaymentValidator.js` and other callers. Stop and check with me where noted.
- Run the full `npm test` at the end.

## Fix 1: fixed-price lines never reach the asset cutoff

**File:** `src/datamodel/validators/scm/purchaseRequisitionValidator.js`

**Cause:** `checkLines()` calls `checkLineType()` before `validateGLPPMLines()`. `checkLineType()` rewrites `line.lineType` from `Fixed_Price` to `Fixed Price`. `validateGLPPMLines()` then tests `requisitionLine.lineType === 'Fixed_Price'`, which is false, so it computes `quantity * unitPrice`. On a fixed-price line both are undefined, the total is `NaN`, and `updateAccountCategory()` never picks the asset account or asset expenditure type (cutoff $4,670).

**Change:** stop relying on the mutated value. The simplest option is to move the `Fixed_Price` → `Fixed Price` rewrite out of `checkLineType()` and do it once after all line validation, for example at the end of `validate()` next to `removeNonAsciiChar()`. Make sure nothing else between the two points reads `lineType`. Alternatively, compute the total with a helper that accepts both spellings. Either way, `checkLineType()` should only validate and shouldn't mutate.

**Tests:**
- Fixed-price line, amount 5000, GL distribution: the account becomes the category's `assetErpAccountCode`.
- Fixed-price line, amount 100: the account becomes `defaultErpAccountCode`.
- A PPM equivalent of each, checking `ppmAssetExpTypeCode` / `ppmExpTypeCode`.
- The output payload still has `lineType: 'Fixed Price'`.

## Fix 2: blank error message when distribution percentages don't total 100

**File:** `purchaseRequisitionValidator.js`, `checkLineType()`

**Cause:** the code calls `sprintf(ERROR_MESSAGES.invalidMPercentMustTotal100, ...)`. The key in `validators/common.js` is `invalidPercentMustTotal100`, so `sprintf(undefined)` returns `''`.

**Change:** fix the key name.

**Test:** a quantity line with two distributions at 60 and 30 percent returns the message `Line 1: Distribution Percentages must total to 100.` with property `lines.percent`.

## Fix 3: the expenditure-type/category check exits early

**File:** `purchaseRequisitionValidator.js`, `verifyPurchasingTypeAndExpenditureType()`

**Cause:** inside the nested loops, two `return` statements end the whole method:
- When a distribution has no `ppmSegments` (a GL distribution), it returns. Every later distribution and line is skipped.
- When `ScmPurchasingCategory.getByName()` finds nothing, it returns.

**Change:** the GL case should `continue` the inner loop. The missing-category case should `continue` the outer loop. Also guard `findExpenditureTypeForPurchasingCategory()` returning `null`/`undefined` as well as `[]`. (Use `!expenditureType?.length` in place of `expenditureType.length == 0`, which removes an `eqeqeq` disable.)

**Test:** line 1 has a GL distribution and line 2 has a PPM distribution whose expenditure type isn't valid for its category. The method must still replace line 2's expenditure type, or report `invalidExpenditureType` when the category has no valid types.

## Fix 4: PPM errors pile up across distributions

**Files:** `purchaseRequisitionValidator.js` (`checkLines()`, `validateGLPPMLines()`), plus `ppm/ppmSegmentValidator.js`

**Cause:** `checkLines()` creates one `PpmSegmentValidator` and reuses it for every PPM distribution on every line. That class keeps `errors`, `warnings`, `endDates` and the `output*` fields on the instance and resets them only in the constructor. Every later call returns the earlier errors again, so one bad distribution makes every later PPM distribution fail too. `journalInputValidator.js` avoids this by creating a new instance per line.

**Change:**
1. In the requisition validator, create a new `PpmSegmentValidator` for each PPM distribution, following the journal validator's pattern.
2. Also make `PpmSegmentValidator.validate()` safe to reuse by resetting `errors`, `warnings`, `endDates` and the four `output*` fields at the start of `checkPpmCostingForErrors()`.

**Check with me before step 2.** `invoicePaymentValidator.js` (line ~64) has the same reuse bug and step 2 fixes it too. Also confirm that no caller depends on the accumulated state: grep for `new PpmSegmentValidator` and read each caller (`glValidation.js`, `erpValidation.js`, `ppmValidation.js`, `journalInputValidator.js`).

**Tests:**
- Two PPM distributions, the first with an invalid project and the second valid: exactly one project error, tied to the first distribution.
- If step 2 is done, a `ppmSegmentValidator` unit test that calls `validate()` twice on one instance and checks that the second result has no errors from the first.

## Fix 5: supplier-site purchasing flag and dates are never checked

**File:** `src/datamodel/validators/validator-rules/supplier-rules.js`, `checkSupplierSiteCode()`

**Cause:** the purchasing-site and effective-date checks sit inside `if (!supplierSiteCount && transactionType)`. When the site exists, the count is non-zero (Postgres returns it as a string such as `"1"`), so the block is skipped. When the count is 0, the method has already returned. The only way into the block is an empty `supplierSiteCode`, and then `getBySupplierNumberAndCode()` returns null and `supplierSite.paySite` throws a TypeError, which becomes a 500 error.

**Change:** run the block when the site was found: `if (Number(supplierSiteCount) > 0 && transactionType)`. Also return early when `supplierNumber` or `supplierSiteCode` is missing, and guard against `supplierSite` being null.

**Check with me before merging.** This turns on checks that have never run, for **both** requisitions (`purchasingSite`) and invoice payments (`paySite`). Some boundary apps may start getting rejections they didn't get before. Report how many sites in the local extract have `purchasing_site`/`pay_site` false so I can judge the impact. Also, `isDateValid()` in this file ignores the start date (it only returns `date <= end`). Point that out but don't change it unless I say so.

**Tests** (in the requisition test file, and add matching cases to `invoicePaymentValidator.test.js`):
- An existing site with `purchasingSite: false` returns `invalidSite`.
- An existing site whose `effectiveEndDate` is before the transaction date returns `invalidSupplierSiteDate`.
- An empty `supplierSiteCode` returns `missingSupplierSiteCode` and doesn't throw.

## Fix 6: error property paths and line numbers

**File:** `purchaseRequisitionValidator.js`

These are smaller, but they make the error output hard to map back to the payload:

1. `validateGLPPMLines()` passes the bare `lineNum` (0-based) to `GlSegmentsValidator.validate()` as `linePathPrefix`. Line 0 is falsy, so the first line gets no prefix. The code then prefixes the result again with `lines[n].distribution[n].`. Pass `` `lines[${lineNum}].distributions[${distNum}]` `` as the prefix and stop adding a second one. Do the same for the PPM validator, whose `validate()` takes `linePathPrefix` as its fourth argument. Use `distributions` (plural) to match the schema field.
2. `glBothSegmentsDetailed` reports 0-based line and distribution numbers. Every other line message is 1-based. Make it 1-based.
3. `checkDeliveryLocation()` and `checkDeliveryDate()` are called with `(line, lineNum, validationContext)` but declare `(line, _validationContext)`. Accept `lineNum` and use `` `lines[${lineNum}].deliveryToLocationCode` `` / `` `lines[${lineNum}].requestedDeliveryDate` `` as the property. (The current `deliveryDateInvalid` property is `lines.deliveryDate`, which isn't a real field.)
4. `checkLines()` is called with `validationContext` twice. Drop the extra argument.
5. `validateAgreementNumber()` has `log.debug(log.debug(...))`. Remove the outer call.

**Tests:** update any existing assertions on property strings. Add one test asserting the GL error property for line 1 / distribution 2.

## Fix 7: missing or wrong message properties and text

**File:** `src/datamodel/validators/common.js`

- Add `MESSAGES_PROPS.invalidSupplierDate` (value `supplierNumber`) and `MESSAGES_PROPS.notUserRole` (value `requesterEmailAddress`). Both are used but undefined today, so they come out as `ScmPurchaseRequisition.undefined` and `undefined`. `userRules` is only used by the requisition validator today. `supplierRules` is also used by `invoicePaymentValidator`, so check that `supplierNumber` is the right property there too.
- `emptyRequisitionLines` and `linesExceedsMaximum` have properties `invoiceLines` / `invoiceLines.length`, and `linesExceedsMaximum` says "Invoice lines cannot exceeds %d." Grep for other users. Only the requisition validator uses these keys today, so change the properties to `lines` / `lines.length` and the message to `Requisition lines cannot exceed %d.`
- `boundaryApplicationName`'s property is misspelled `header.boundarayApplicationName`. Fix it. This is shared by every action request.

**Tests:** update the two existing tests that assert these keys; they read the constants, so they may pass unchanged. Run the whole suite, since the header property is shared.

## Fix 8: status query in the stored request payload

**File:** `src/datamodel/actionrequest/ActionRequest.js`, `generateActionRequest()`

**Cause:** `statusRequestPayload` is built as `` `${operationName}Status` ``. That works where the operation name and base request name match (`glJournalRequest`, `ppmAwardCreate`, `ppmProjectCreate`). It produces queries that don't exist for `scmPurchaseRequisitionCreate`, `scmInvoicePaymentCreate` and `arInvoiceCreate`, whose status queries are `scmPurchaseRequisitionRequestStatus`, `scmInvoicePaymentRequestStatus` and `arInvoiceRequestStatus`.

**Change:** add an optional fifth parameter `statusQueryName`, defaulting to `` `${operationName}Status` ``, and pass `` `${baseRequestName}Status` `` from the three affected resolvers. Leave the other callers alone.

**Test:** a small unit test on `generateActionRequest()` checking that the payload names the passed query.

## Fix 9: schema descriptions

**File:** `src/datamodel/schemas/scm/ScmPurchaseRequisitionTypes.graphql` (descriptions only, no field changes)

- `ScmPurchaseRequisitionRequestInput.payload`: "ScmInvoicePayment data" → "Purchase requisition data."
- `ScmPurchaseRequisitionInput` description: refers to `scmPurchaseRequisitionRequest`; use `scmPurchaseRequisitionCreate`.
- `ScmPurchaseRequisitionLineInput` description: "must have only one of the two types of segments" belongs on the distribution, not the line. Describe the line instead.
- `ScmPurchaseRequisitionDistributionInput`: the description says "GL Journal Entry or PPM Cost". Change it to a requisition distribution with exactly one of GL or PPM segments.
- `ppmSegments` / `ppmSegmentString`: the current text says they override GL segments. The code rejects `glSegments` + `ppmSegments`, and when `glSegmentString` is sent with `ppmSegments` the GL string wins. Describe what happens, or better, tell me that `checkSegmentType()` should also reject `glSegmentString` + `ppmSegments` (it runs before strings are parsed, so it misses that case). Don't change that rule without asking.
- Add descriptions to `transactionDate`, `lines`, `agreementNumber`, `requestedDeliveryDate`, `distributions`, `supplierItem`, `amount`, `percent`, `quantity` (use the wording in `ScmPurchaseRequisition-2-dataTypes.md` in the docs repo, below).

Run `npm test` so the graphql-eslint rules check the file.

## Out of scope (mention, don't change)

- The resolver sets `line.accountingDate` when it defaults the delivery date, but the validator reads `purchaseRequisition.accountingDate`, which is never set. PPM and GL date checks always use today. Tell me whether you think this was intended.
- The `scmPurchaseRequisitionRequestStatusByConsumerReference` and `...ByBatchId` resolvers exist in `ScmPurchaseRequisition.js`, but the `.graphql` query file doesn't declare them, so they can't be called. Don't add them to the schema without asking.
- `requisitionSourceName` isn't validated against the consumer mapping (GL Journal validates its source). Flag it only.

## Docs follow-up

The docs live in `../graphql-data-servers-docs/src/3 GraphQL API/3.2 Oracle ERP Data Server/3.2.3 Action Requests/3.2.3.3 SCM Requisition/`. They currently describe the intended behavior plus a few current bugs. After the fixes, update `ScmPurchaseRequisition-3-validations.md`:

- Remove the note that percentage errors come back blank (fix 2).
- Move the supplier site purchasing flag and effective dates from "Checks Not Performed by the API" into the Supplier section (fix 5, if I approve it).
- Update the error table: the line-limit message text and properties (fix 7), the delivery property paths (fix 6), and the "(not set)" properties (fix 7). Remove the "(not set)" note once none are left.

## Final report

When done, give me:
- the list of changed files;
- the test results (`npm test` summary line);
- answers to each "check with me" point;
- anything you found that this plan got wrong.
