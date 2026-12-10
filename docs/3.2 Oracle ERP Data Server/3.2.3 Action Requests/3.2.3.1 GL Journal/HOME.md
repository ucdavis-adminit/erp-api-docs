# 3.2.3.1 GL Journal

### Overview

The journal voucher is the primary interface for loading transactions into Oracle from boundary systems.  It is used regardless of whether the expenses are costs which can be applied to the general ledger or must be expensed to the PPM sub-ledger.  The data model in the request allows for all fields which might be needed for GL or PPM transactions to be provided.  However, it is up to the caller to know and fill out the fields properly.  Where possible, the API will reject invalid data prior to it being sent to Oracle.

This API replaces the KFS GL Collector process.  While the valid values of the FAU components (now called chartstring segments) have changed, the basic concepts of feeding transactional data to the financial system have not.  As always, transactions submitted to the GL must be balanced between debits and credits.  Valid values must be used for certain fields, and fields have content and length limits.

The correct values to use for chartstring segments is out of scope for this documentation.  This API is the mechanism by which you submit values already determined to be functionally correct to the financial system.  Other operations on this server provide data retrieval and validation tools to support generation of correct data payloads for the API.

Please see below in this document for examples of payloads into this API.

### Access Controls

* Required Role: `erp:writer-journal`

### Supporting Operations

Other operations which should be used to pre-validate chartstring segments are below.  Please see <https://financeandbusiness.ucdavis.edu/aggie-enterprise/chart-of-accounts/redesign> for information about each of these segments.

* [`erpEntity`]({{Queries.erpEntity}})
* [`erpFund`]({{Queries.erpFund}})
* [`erpFinancialDepartment`]({{Queries.erpFinancialDepartment}})
* [`erpAccount`]({{Queries.erpAccount}})
* [`erpPurpose`]({{Queries.erpPurpose}})
* [`erpProject`]({{Queries.erpProject}})
* [`erpProgram`]({{Queries.erpProgram}})
* [`erpActivity`]({{Queries.erpActivity}})

For validating combinations, the following two operations are provided, differing only in their input format.

* [`glValidateChartSegments`]({{Queries.glValidateChartSegments}})
* [`glValidateChartstring`]({{Queries.glValidateChartstring}})

### Managed Project Cost Entries (PPM/POET)

In addition to the standard GL-type of transaction which aligns with the KFS general ledger, Oracle Financials also utilizes a sub-ledger for tracking costs against managed projects.  This loosely matches contracts and grants (award-based) accounts from KFS, but PPM (Project and Portfolio Management) encompasses more than that.

For expenses (or income) which are to be recorded against these managed projects, the expense must be recorded in the sub-ledger first, using a different set of chartstring values.  This interface allows you to provide both GL and PPM sub-ledger transactions in the same payload.  (Any attempt to record transactions against a managed project directly (using GL segments) will be rejected.)

For PPM, you must use a different set of input strings on the journal line, utilizing the 4 fields below (all required):

* `p`roject
* `o`rganization (same values as `ErpFinancialDepartment`)
* `e`xpenditureType (same values as `ErpAccount`)
* `t`ask

Tasks are child records to each project.  You can obtain the list of valid tasks for any project by referencing the `PpmProject.tasks` property.

There are also the two segments listed below.  For API-based use, the framework will pull the correct award and funding source for any sponsored projects.  For file-based submissions, the default values must be included by querying from the `ppmProject` operation.  You can check whether you need to include these by referencing the `sponsoredProject` property on the `PpmProject`.

* award (only for sponsored projects)
* fundingSource (only for sponsored projects)

As with the GL segments, the API provides the operations below for lookups and validation:

* [`ppmProject`]({{Queries.ppmProject}})
* [`ppmExpenditureType`]({{Queries.ppmExpenditureType}})
* [`ppmOrganization`]({{Queries.ppmOrganization}})
* [`ppmSegmentsValidate`]({{Queries.ppmSegmentsValidate}})

### Volume of Data

Unlike the use of the KFS ledger, the Oracle Financials general ledger will be a thin ledger.  This means that the level of detail that is allowed to be loaded into the ledger will be limited to summary level information.  It is required that you summarize data down as much as possible to the chartstring segments while being able to retain a link to the source of the transactions.  (E.g., an order number, batch number, or a transaction date)  Submitting lines for each source line item in an external billing system will not be allowed.  Failure to summarize data to an acceptable level will result in loss of API or journal upload access.

### Journal Balancing

As with the KFS ledger, journal payloads must balance.  (debit = credits)  Each API payload is a single journal (document number in KFS).

While lines with `glSegments` and `ppmSegments` are posted to different ledgers, we can balance across them when creating journals.  Offset entries are required by Oracle to keep the GL in balance until sub-ledger accounting processes execute.  These will be created by the integration framework for you and applied to a central clearing location outside of your department's cost center.

### Basic Use

1. Call the operation (`glJournalRequest`) providing a data payload with the proper structure.  (See [`GlJournalRequestInput`]({{Types.GlJournalRequestInput}}))
2. GraphQL Server will validate content format and reject if invalid.
3. API Server will perform request-specific validation against a local copy of Oracle ERP data.
4. A failure in either of these initial validations will result in an error response with no request being generated.
5. Passing validation will save the request to allow for pickup by the integration platform for processing.
6. A request tracking ID will be generated and returned to allow for the consumer to check on the status of the request and obtain results when completed.
7. At a later time, use the generated request tracking ID against the [`glJournalRequestStatus`]({{Queries.glJournalRequestStatus}}) operation to determine if the request was processed successfully

<!-- End copy to GraphQL API Docs -->

### Operations

#### `glJournalRequest`

> Submits a journal voucher data object for validation and submission to the Oracle ERP system.  Returns a handle with the results of the request submission.  This handle contains the operation to submit back to this server to get the results.

* **Parameters**
  * `data : GlJournalRequestInput!`
* **Returns**
  * `GlJournalRequestStatusOutput!`

#### `glJournalRequestStatus`

> Retrieves a GlJournal by the unique request ID assigned by the API upon submission of the request.

* **Parameters**
  * `requestId : String!`
* **Returns**
  * `GlJournalRequestStatusOutput`

#### `glJournalRequestStatusByConsumerTracking`

> Retrieves a GlJournal by the unique tracking ID provided by the consumer during submission of the request.

* **Parameters**
  * `consumerTrackingId : String!`
* **Returns**
  * `GlJournalRequestStatusOutput`

#### `glJournalRequestStatusByConsumerReference`

> Retrieves a list of GlJournals by the reference ID provided by the consumer during submission of the request.

* **Parameters**
  * `consumerReferenceId : String!`
* **Returns**
  * `[GlJournalRequestStatusOutput!]!`

### Related Lookup Objects

> These are the data types which will be needed to support this API as they provide valid values for fields either provided by the consumer or for internal validations.

* **GL ChartStrings**
  * [`ErpAccount`](../3.2.1%20Data%20Objects/ErpAccount.md)
  * [`ErpActivity`](../3.2.1%20Data%20Objects/ErpActivity.md)
  * [`ErpEntity`](../3.2.1%20Data%20Objects/ErpEntity.md)
  * [`ErpFinancialDepartment`](../3.2.1%20Data%20Objects/ErpFinancialDepartment.md)
  * [`ErpFund`](../3.2.1%20Data%20Objects/ErpFund.md)
  * [`ErpProgram`](../3.2.1%20Data%20Objects/ErpProgram.md)
  * [`ErpProject`](../3.2.1%20Data%20Objects/ErpProject.md)
  * [`ErpPurpose`](../3.2.1%20Data%20Objects/ErpPurpose.md)
* **Journal Entry Support**
  * [`GlAccountingPeriod`](../3.2.1%20Data%20Objects/GlAccountingPeriod.md)
* **PPM Costing**
  * [`PpmProject`](../3.2.1%20Data%20Objects/PpmProject.md)
  * [`PpmTask`](../3.2.1%20Data%20Objects/PpmTask.md)
  * [`PpmExpenditureType`](../3.2.1%20Data%20Objects/PpmExpenditureType.md)
  * [`PpmOrganization`](../3.2.1%20Data%20Objects/PpmOrganization.md)
  * [`PpmFundingSource`](../3.2.1%20Data%20Objects/PpmFundingSource.md)
  * [`PpmAward`](../3.2.1%20Data%20Objects/PpmAward.md)

  <!-- * [`GlAccountAlias`](../3.2.1%20Data%20Objects/GlAccountAlias.md) -->
  <!-- * [`GlAccountingCombination`](../3.2.1%20Data%20Objects/GlAccountingCombination.md) -->
  <!-- * [`GlJournalCategory`](../3.2.1%20Data%20Objects/GlJournalCategory.md) -->
  <!-- * [`GlJournalSource`](../3.2.1%20Data%20Objects/GlJournalSource.md) -->
<!-- * **PPM Costs Support** -->
  <!-- * [`PpmDocumentEntry`](../3.2.1%20Data%20Objects/PpmDocumentEntry.md) -->
  <!-- * [`PpmDocument`](../3.2.1%20Data%20Objects/PpmDocument.md) -->
  <!-- * [`PpmExpenseCategory`](../3.2.1%20Data%20Objects/PpmExpenseCategory.md) -->
  <!-- * [`PpmProjectStatus`](../3.2.1%20Data%20Objects/PpmProjectStatus.md) -->
  <!-- * [`PpmProjectType`](../3.2.1%20Data%20Objects/PpmProjectType.md) -->
  <!-- * [`PpmTransactionSource`](../3.2.1%20Data%20Objects/PpmTransactionSource.md) -->


## Request Object Data Types

> Objects passed when making calls to the operations above.

* Main Object: `GlJournalRequestInput`

| Property Name | GraphQL Type                                      | Notes                                                              |
| ------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| header        | [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)! | Header information required on all action requests                 |
| payload       | `GlJournalInput`!                                 | The main payload used to create the journal in Oracle.  See below. |

<!-- | preValidate   | Boolean                                           | Whether to run more time consuming validations before sending to Oracle. | -->

* Child Request Objects:
  * [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)
  * `GlJournalLineInput`
    * [`GlSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=glsegmentinput)
    * [`PpmSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=ppmsegmentinput)

### Response Objects

* `GlJournalRequestStatusOutput`
  * Child Request Objects:
    * [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)

### Object Properties

> Note: Object properties are for general documentation only.  The definitive data model is defined by the SDL retrieved from the graphql servers.

#### `GlJournalInput`

| Property Name        | GraphQL Type             | Notes                               |
| -------------------- | ------------------------ | ----------------------------------- |
|                      |                          | **Journal Header Fields**           |
| journalSourceName    | NonEmptyTrimmedString80! |                                     |
| journalCategoryName  | NonEmptyTrimmedString80! |                                     |
| journalName          | ErpNameField100!         |                                     |
| journalDescription   | ErpDescriptionField240   |                                     |
| journalReference     | GlReferenceField25!      |                                     |
| accountingDate       | LocalDate                | The accounting date of the journal. |
| accountingPeriodName | NonEmptyTrimmedString15  |                                     |
|                      |                          | **Journal Lines**                   |
| journalLines         | `[GlJournalLineInput!]!` |                                     |

#### `GlJournalLineInput`

> Represents a single journal line or PPM Cost.  Every line must have a set of GL _or_ POET segments and a credit or debit amount.  All other fields are optional.

| Property Name            | Type                                    | Notes                                                                                                                                                                                                                       |
| ------------------------ | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                          |                                         | **GL Distribution / PPM Costing Fields**                                                                                                                                                                                    |
| glSegments               | [`GlSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=glsegmentinput)  | GL Segment fields.  Only those with non-default values need to be filled.                                                                                                                                                   |
| glSegmentString          | GlSegmentString                         | Delimited complete GL segment string.  All fields of the GL Accounting Key must be provided.                                                                                                                                |
|                          |                                         | PPM POET segment values.  If provided, this will override any provided GL segments.                                                                                                                                         |
| ppmSegments              | [`PpmSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=ppmsegmentinput) | PPM POET segment values.  If provided, this will override any provided or default GL segments.  Any non-provided values which are present in the ppmSegmentDefaults property of the header will be filled in automatically. |
| ppmSegmentString         | PpmSegmentString                        | Delimited complete PPM segment string.  All required segments must be provided.  Award and funding source are optional on non-sponsored projects.                                                                           |
|                          |                                         | **Transaction Line Details**                                                                                                                                                                                                |
| creditAmount             | NonNegativeFloat                        | Debit amount of the GL transaction or PPM Cost.  Only one of debitAmount and creditAmount may be specified on a line.                                                                                                       |
| debitAmount              | NonNegativeFloat                        | Credit amount of the GL transaction or PPM Cost.  Only one of debitAmount and creditAmount may be specified on a line.                                                                                                      |
| externalSystemIdentifier | GlReferenceField10!                     | This 10-character field is intended to aid with linking boundary systems transactions to Oracle Cloud summarized journal entries for the purposes of reconciliation.                                                        |
| externalSystemReference  | GlReferenceField25                      | This 25-character field is intended to aid in additional linking of boundary systems transactions, as needed, to Oracle Cloud summarized journal entries for the purposes of reconciliation.                                |
| ppmComment               | GlDescriptionField40                    | Expenditure comment for PPM transactions.  Will be ignored for GL transactions.     
| glide                    | [`GlideInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=glideinput)      | GLIDe fields. These fields are optional.                                         |

#### `GlJournalRequestStatusOutput`

> Output type for GLJournal requests and follow-up status updates.
>
> Contains the overall request status.


| Property Name     | Type                                         | Notes                                                                                                          |
| ----------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| requestStatus     | [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)! | General action request status and tracking information.                                                        |
| validationResults | [`ValidationResponse`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=validationresponse)   | Errors found when validatating the payload data.  These must be corrected before the request will be accepted. |


## GLJournal API Validations

Validation runs in two stages. The GraphQL server checks the payload's shape first; if that fails you get a standard GraphQL `errors` array and no request status. If the shape is fine, the API runs the data checks below against a local copy of Oracle data.

The data checks run in three steps, and a step only runs if the one before it found no errors:

1. [Journal-level checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=journal-level-checks): source, category, accounting period and date.
2. [Line structure checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=line-structure-checks): line count, segment type, amounts and balancing.
3. [GL segment checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=gl-segment-checks) and [PPM segment checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=ppm-segment-checks) on every line.

So a journal with a closed accounting period reports only the period error, even if its lines also have bad chartstrings. The [request header checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=request-header-checks) always run. Within a step, every error found is returned in `validationResults.errorMessages`, with the matching property path at the same index in `validationResults.messageProperties`. Any error rejects the whole request.

The GL and PPM segment checks on this page are shared. Purchase requisitions, invoice payments, AR invoices and the `glValidateChartstring` / `ppmSegmentsValidate` queries all run the same checks, and their pages link here.

### Per GraphQL Data Model and Type Resolvers

> Enforced by the GraphQL parser and the data types in the schema.

* Valid JSON data structure.
* Required fields are present: `journalSourceName`, `journalCategoryName`, `journalName`, `journalReference` and `journalLines`, and `externalSystemIdentifier` on every line.
* String fields are non-blank after trimming and within their maximum length (for example `journalReference` ≤ 25 characters and `externalSystemIdentifier` ≤ 10 characters).
* `accountingDate` is a `YYYY-MM-DD` date.
* `debitAmount` and `creditAmount` are not negative.
* `GlSegmentInput` has `entity`, `fund`, `department` and `account`, and every segment matches its format.
* `PpmSegmentInput` has `project`, `task`, `organization` and `expenditureType`.
* `glSegmentString` and `ppmSegmentString` match their delimited formats.

### Request Header Checks

* `boundaryApplicationName` must be provided.
* The consumer ID taken from your API credentials must exist and be enabled. (Any `consumerId` in the header is replaced with the authenticated one.)
* `consumerTrackingId` must not match a request you previously submitted successfully. Rejected and `validateOnly` requests aren't saved, so you can reuse their tracking IDs.

### Defaults Applied Before Validation

* `accountingDate`: if omitted, today's date.
* `accountingPeriodName`: if omitted, the period containing the `accountingDate`.
* `glSegmentString` / `ppmSegmentString`: parsed into `glSegments` / `ppmSegments`. If a line has both the object and the string of the same kind, the object is used and the string is discarded.
* Consumer settings: the API looks up the mapping for your consumer ID, your `journalSourceName` and your `journalCategoryName`. If the integration team has set [feature flags](/6.X%20Integration%20Platform%20Infrastructure/6.5%20Support%20Tables/6.5.2%20Consumer%20Information/HOME?id=consumer-feature-flags) on that mapping, they relax some of the rules below. Each rule a flag affects names the flag.

### Journal-Level Checks

* `journalCategoryName` must be `UCD Recharge`.
* Your consumer ID must have an enabled consumer mapping for this `journalSourceName` and `journalCategoryName`.
* `journalReference` must not be blank.
* At least one journal line is required.
* No more than 10,000 lines. (The limit is set by the `MAXIMUM_JOURNAL_LINES` server setting.)
* `accountingDate` must not be in the future.
* The accounting period:
  * must exist;
  * must have been opened (a period with status *Never Opened* is rejected);
  * must have status *Open* or *Future*, so closed periods are rejected;
  * must not be an adjustment period (for example period 13);
  * must not be past its cutoff. Today must be on or before the period's journal cutoff date, or its end date if it has no cutoff date. With the `allow_ext_period_cutoff` flag, the period's *extended* journal cutoff date is used instead, when the period has one.
* `accountingDate` must fall within the start and end dates of the accounting period.

### Line Structure Checks

* At least two journal lines are required.
* Each line must have exactly one kind of chartstring: GL (`glSegments` or `glSegmentString`) or PPM (`ppmSegments` or `ppmSegmentString`). A line with both kinds, or neither, is rejected.
* Each line must have a non-blank `externalSystemIdentifier`.
* Each line must have a positive amount in `debitAmount` or `creditAmount`.
* Total debits must equal total credits, to the cent. GL and PPM lines balance together.

### GL Segment Checks

* `entity`, `fund`, `department` and `account` are required and may not be all zeros.
* Each segment that isn't all zeros is looked up in Oracle data and must:
  * exist;
  * be enabled;
  * be a detail value, not a summary-only (parent) value;
  * be active today, between its start and end dates. Segment dates are checked against today's date, not the `accountingDate`.
* A `project` must be a GL-only project, a descendant of `GLG000000A`. Managed (PPM) projects must be sent on lines with PPM segments. The `allow_ppm_project` flag removes this restriction.
* The segments must pass the [cross-validation rules](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=cross-validation-rules), the [entity restrictions](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=entity-purpose-restrictions) and the [boundary application rules](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=boundary-application-rules) below.
* If all of the above pass and the 11-segment combination already exists in Oracle, it must not be disabled.

#### Cross-Validation Rules

These mirror Oracle's cross-validation rules (CVRs). "Below" means the value itself or any descendant of it in the segment hierarchy. A rule is only checked when the segments it compares are present on the line. For example, `EXP_PURPOSE_REQ` isn't checked when `purpose` is left out of `glSegments`.

| Rule ID              | Description                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXP_PURPOSE_REQ`    | Expense accounts (`5XXXXX` and below) must have a purpose other than `00`.                                                                                                                        |
| `AUX_FUND_PURPOSE`   | Expenses on Auxiliary Funds (`1100C` and below) must use purpose `76` (Auxiliary Enterprises), and purpose `76` may only be used with Auxiliary Funds.                                            |
| `DEPR_ACCT_PURPOSE`  | Depreciation accounts (`54000A` and below) must use purpose `65`.                                                                                                                                 |
| `AGENCY_FUND_ACCT`   | Funds Held for Others accounts (`22700B` and below) may only be used with Agency Funds (`5000A` and below).                                                                                       |
| `SUBCONT_ACCT_FUND`  | Sub-contract service accounts (`53300B` and below) may only be used with Contracts and Grants (`2000B`) or Federal Appropriations (`2085B`) funds and below.                                      |
| `CAPITAL_ACCT_FUND`  | Capital Asset (`16000B`) and Accumulated Depreciation (`16500B`) accounts and below may only be used with NICA Funds (`4000A` and below).                                                         |
| `CAP_EXP_SALES_FUND` | Purchases to be Capitalized accounts (`52500B` and below) may not be used with Sales and Services funds (`1210D` and below).                                                                      |
| `COFI_NO_EXTREVENUE` | Revenue accounts under `40000A`, `40500A`, `41000A`, `43000A`, `44000A`, `45000A`, `46900A` or `46910A` may not be used with University Common funds (`13U0D` and below).                         |
| `UCDH_FUND_ENTITY`   | Hospital Income funds (`12000` and below) may only be used with the UCDH entity (`3210` and below).                                                                                               |
| `SMITHFUND_PURPOSE`  | ANR (entity `3310` and below) expenses on Smith Lever Federal Appropriations (`2090C` and below) must use the Public Service purpose (`62` and below).                                             |
| `SMITHFUND_PROGRAM`  | ANR (entity `3310` and below) expenses on Smith Lever Federal Appropriations (`2090C` and below) must use an ANR Local program (`91B` and below).                                                 |
| AES Common Fund      | The AES Common Operating Fund (`13U02` and below) may only be used with purposes `45` (AES Research), `78` (Financial Aid), `43` (Academic Support) or `00`.                                      |
| Impairment           | Impairment of Capital Asset accounts (`53700B` and below) must use purpose `66`, and purpose `66` may only be used with those accounts.                                                           |
| Gift Funds           | Gift funds (`1010C`, `1020C`, `3000C`, `6000C`, `7000C`, `8000C` and below) may only be used with accounts under `74000B`, `46900B`, `48000B`, `48200B`, `48220B`, `48230B`, `48311C`, `1XXXXX`, `2XXXXX`, `3XXXXX`, `5XXXXX` or `8XXXXX`. |
| Financial Control    | Accounts `102030`, `780030`, `780035`, `785030`, `785035`, `724030`, `725030` and `830030` may not be used with entities under `131B` or `132B`. Accounts `102120`, `780120`, `780125`, `785120`, `785125`, `724120`, `725120` and `830120` may not be used with entities under `133B`. |

The API doesn't check every Oracle CVR. These are not checked, so a journal that breaks one passes API validation and fails when Oracle imports it:

* `INTEREST_FUND_ACCT`: accounts under `23500C` or `29500C` only with Split Interest funds under `2210B`.
* `PDST_ACCT_FUND`: Professional Degree Supplemental Tuition revenue (`40100C`) only with PDST funds (`1410C`).
* `INTEXP_ACCT_FUND`: interest expense (`58000C`, `58020C`) only with Debt Service funds (`2400B`).
* `UCDH_BS_DEPT`: balance sheet transactions in entity `3210` only in department `9500000`.
* `HATCHFUND_PURPOSE`: ANR expenses on Hatch funds (`2085C`–`2088C`) only with Organized Research purposes.

#### Entity Purpose Restrictions

Purpose code use is limited by entity. Only the combinations configured in Oracle's related values for the `UCD Entity` and `UCD Purpose` value sets are allowed, and the error message lists the purposes allowed for the entity. The table below was extracted from DEV2 / SUAT on 6/15/23 and may be out of date.

[](./entity-purpose-restrictions.txt ':include :type=markdown')

<!-- table above extracted via Query Below:

SELECT value_1 as entity, s1.name as entity_name, value_2 as purpose, s2.name as purpose_name
    FROM test_erp.value_set_related_values
    join test_erp.gl_segments s1 on s1.code = value_1
    join test_erp.gl_segments s2 on s2.code = value_2
    WHERE value_set_1_code = 'UCD Entity'
      AND value_set_2_code = 'UCD Purpose'
      AND enabled_flag = 'Y'
ORDER BY entity, purpose
-->

#### Entity Department Restrictions

Department code use is limited by entity. Only combinations defined within Oracle are allowed, and the error message lists the entity codes allowed for the department. A department with no entities configured in Oracle is rejected with an `ORACLE CONFIG ERROR` message. That needs to be fixed in Oracle, not in your payload.

Both restrictions are skipped when the entity is all zeros or when the entity, purpose or department failed its own lookup.

#### Boundary Application Rules

These aren't Oracle CVRs. They keep boundary systems away from accounts and funds that are managed centrally. Each one can be lifted for a single consumer mapping by the [feature flag](/6.X%20Integration%20Platform%20Infrastructure/6.5%20Support%20Tables/6.5.2%20Consumer%20Information/HOME?id=consumer-feature-flags) shown.

| Rule                                                                                                                                                       | Lifted by              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Net Position accounts (`3XXXXX` and below) are not allowed.                                                                                                | `allow_net_position`   |
| Salary and benefit accounts (`50000A`, `50500A`, `50600A`, `50700A` and below) are not allowed. The reimbursement accounts `500099` and `501099` are always allowed. | `allow_payroll`        |
| Purchases to be Capitalized accounts (`52500B` and below) are not allowed. Record them on a capital project in PPM instead.                                | `allow_capital_in_gl`  |
| Restricted COFI funds may not be used on expense accounts. (See below.)                                                                                    | `allow_cofi`           |
| Contracts and Grants funds (`2000B` and below) are not allowed. These are managed by PPM sponsored projects; send the costs on a PPM line instead.          | `allow_ppm_restr_fund` |
| The `project` segment must be a GL-only project (see above).                                                                                               | `allow_ppm_project`    |

##### COFI Fund Restrictions

Common Operating Funds are distributed by the budget office. The restricted funds may not be used on expense accounts, but will be expensed to by the central office. Instead, boundary systems should use fund `13U00` or `13U02` (depending on the college).

The restriction doesn't apply to departments under Central Finance (`100000C`) or Central Operations (`COFM00C`), or to the ANR entity (`3310` and below).

The list of restricted funds is maintained in the `erp_cofi_fund` table (funds with the restrict flag set). The funds below were restricted when this page was written. See: <https://financeandbusiness.ucdavis.edu/aggie-enterprise/about/cofi/resources> for more information.

| Fund Number | Name                                  |
| ----------- | ------------------------------------- |
| 07427       | UNIVERSITY OPPORTUNITY FUND           |
| 10010       | ANNUAL GIVING PROGRAM ALLOCATIONS     |
| 10500       | SUMMER SESSIONS INCOME                |
| 13U51       | UCOP SYSTEMWIDE ASSESSMENT            |
| 14000       | GRAD STUDIES TUITION INCOME           |
| 14001       | UNIVERSITY TUITION INCOME             |
| 19900       | GENERAL FUNDS                         |
| 19903       | GEN FUND - UTILITIES                  |
| 19904       | S/A UNDERGRADUATE TEACHING EXCELLENCE |
| 19905       | S/A INSTRUCTIONAL EQUIP REPLACEMENT   |
| 19933       | UC GENERAL FUND / FEDERAL OVERHEAD    |
| 19941       | UC GENERAL FUND                       |
| 19942       | NONRESIDENT TUITION                   |
| 66110       | ENDOWMENT ADMIN COST RECOVERY FEE     |
| 68800       | UNIVERSITY PATENT INCOME FUND         |
| 69006       | SSDP ASSESSMENT                       |
| 69240       | PRIVATE GIFT / GRANT STIP INCOME FUND |
| 69250       | CUF SHORT TERM INVESTMENT POOL INC    |
| 69763       | UC LAB FEE RESEARCH PROG / UCHRI      |
| 69820       | INCENTIVE PAYMENTS AND VENDOR REBATES |
| 69823       | CAMPUS COMMON GOODS ASSESSMENT        |
| 69825       | CAMPUS OVERHEAD FUNDS                 |
| 69826       | GEN & EMP PRAC LIAB RECHG             |
| 69831       | ENDOWMENT INFRASTRUCTURE FEE          |
| 69993       | CAMPUS ASSESSMENT FUND                |
| 75079       | GIFT FEE                              |

#### GL Segment Warnings

A segment whose end date is less than 30 days away passes validation but is returned in `validationWarnings`, so you can update the chartstring before it expires. Warnings never reject a request.

### PPM Segment Checks

PPM segments are checked against the journal's `accountingDate` (today's date if none was given). Checks on a segment are skipped when the segment is blank.

#### Project

* The project must exist.
* Projects starting with `DKO` are reserved for kickout transactions and are rejected. The `allow_dko_project` flag allows them.
* Its status must be `ACTIVE` or `PENDING_CLOSE`.
* It must not be a template project.
* It must have a budget (of any amount).
* The accounting date must be within the project's start and completion dates.

The checks stop at the first failure among the `DKO`, status and template checks. The task, award, funding source and expenditure type checks below still run as long as the project exists.

#### Task

* The task must belong to the project.
* It must be chargeable.
* The accounting date must be within the task's start and finish dates.

#### Organization

* Only the first 7 characters are used. The rest of the value is dropped.
* The organization must exist.
* It must be enabled, and the accounting date must be within its effective start and end dates.

#### Expenditure Type

* Only the first 6 characters are used. The rest of the value is dropped.
* The expenditure type must exist.
* Salary and benefit expenditure types (`50000A`, `50500A`, `50600A`, `50700A` and below) skip the remaining checks. With the `allow_payroll` flag, every expenditure type skips them.
* **Revenue accounts.** PPM does not allow revenue on transactions, but certain GL revenue accounts may be sent as expenditure types so that budgetary adjustments can be processed. These aren't PPM expenditure types in Oracle; the integration platform accepts them anyway. They are:
  * children of `41000A` (Sales and Services of Educational Activities) and `48000A` (Non-Capital Private Gifts);
  * children of `40090C`, `40100C`, `40200C`, `40600C`, `48540C`, `74000C`, `77500C`, `78500C` and the old intercampus recharge credit parents `78501C`–`78512C`;
  * the accounts `440001`, `440009`, `469000`, `816001` and `850200`.

  A revenue account may only be used on an `Internal` project, and the task must have its GL posting program, purpose, fund and activity configured in Oracle.
* Any other expenditure type must be allowed on the project's project type, if Oracle restricts it to specific project types. The `allow_any_ppm_exp_type` flag skips this check.
* The accounting date must be within the expenditure type's start and end dates.

#### Award

Only checked on sponsored projects. On other projects the award isn't validated.

* If the award is blank or all zeros, the project's default award is used. If the project has none, the line is rejected. This usually means the project setup in Oracle is incomplete and must be fixed before transactions can be sent to it.
* The award must be linked to the project.
* Its status must be `ACTIVE`, `UNDER_AMENDMENT`, `EXPIRED`, `HOLD` or `N/A`.
* The accounting date must be within the award's start and close dates.

#### Funding Source

Only checked on sponsored projects. On other projects the funding source isn't validated.

* The University Common funds `13U00`, `13U01` and `13U02` are rejected. General-funded tasks may not receive external revenue.
* If the funding source is blank or all zeros, the project's default funding source is used. If the project has none, the line is rejected.
* The funding source must be linked to the project.
* The funding source's dates aren't checked.

### Values the API Changes Before Submission

The stored request (`actionRequestPayload` on the status) shows the final values.

| Field                                                  | Change                                                                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `accountingDate`                                       | Set to today when omitted.                                                   |
| `accountingPeriodName`                                 | Set to the period containing the `accountingDate` when omitted.              |
| `journalLines.glSegmentString`                         | Parsed into `glSegments`.                                                    |
| `journalLines.ppmSegmentString`                        | Parsed into `ppmSegments`.                                                   |
| `journalLines.ppmSegments.organization`                | Cut to its first 7 characters.                                               |
| `journalLines.ppmSegments.expenditureType`             | Cut to its first 6 characters.                                               |
| `journalLines.ppmSegments.award` and `.fundingSource`  | Filled in with the project's defaults on sponsored projects when left blank. |

### Checks Not Performed by the API

Oracle may still reject a journal that passes the API for these reasons. Any such failure appears in `processingResult` on a later status check.

* The Oracle CVRs listed under [Cross-Validation Rules](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=cross-validation-rules) as not checked.
* A cross-validation rule whose segment is left out of `glSegments` (for example no `purpose` on an expense account).
* GL segment start and end dates against the `accountingDate`. The API compares them with today's date.
* A line with both `debitAmount` and `creditAmount` filled in.
* `journalSourceName` itself. The API only checks that your consumer mapping allows it.

### GL Journal Error Messages

> Errors specific to journals. Line numbers in these messages and the `[n]` indexes in property paths both start at 0, so line `0` is the first journal line.

<!-- tells: off -->
| Message                                                                                                                       | Property                                     |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Invalid Journal Category Passed.  Must be: "UCD Recharge".                                                                   | `journalCategoryName`                        |
| You are not allowed to use that Journal Source / Category combination (%s, %s).                                              | `journalSourceName`                          |
| journalReference is required                                                                                                  | `payload.journalReference`                   |
| Journal lines cannot be empty.                                                                                                | `journalLines`                               |
| Journal lines cannot exceed %d.                                                                                               | `journalLines.length`                        |
| Date (%s) can not be after current date.                                                                                      | `accountingDate`                             |
| Accounting period %s does not exist.                                                                                          | `accountingPeriodName`                       |
| Accounting period %s is not open for posting transactions.                                                                   | `accountingPeriodName`                       |
| Accounting period %s has been closed and may no longer be used.                                                              | `accountingPeriodName`                       |
| Accounting period %s is an adjustment period. Adjustment periods may not be used.                                            | `accountingPeriodName`                       |
| It is past the cutoff date for Accounting period %s. (%s) You must update to use an accounting date for the current period.  | `accountingPeriodName`                       |
| It is past the final cutoff date for Accounting period %s. (%s) You must update to use an accounting date for the current period. | `accountingPeriodName`                  |
| Accounting dates (%s) must fall within the start and end dates of the given accounting period (%s).                          | `accountingDate`                             |
| Journals must have at least 2 journal lines.                                                                                  | `lines.length`                               |
| Exactly one segment type is required.  A line may not contain both PPM and GL segment attributes.                            | `[glSegments \| ppmSegments]`                |
| externalSystemIdentifier is required on line %s                                                                               | `journalLines[n].systemIdentifier`           |
| Line %s: Must have a positive non-zero amount in either the debitAmount or creditAmount fields.                              | `journalLines[n].credit, journalLines[n].debit` |
| Credits and debits of journal lines must balance to zero. Total Debits: %s - Total Credits: %s                               | `[creditAmount \| debitAmount]`              |
<!-- tells: on -->

GL segment errors use the path `journalLines[n].glSegments.<segment>`, for example `journalLines[2].glSegments.fund`. For a cross-validation rule, `<segment>` is the segment the rule's message is about. PPM segment errors use `journalLines[n].ppmSegments.<segment>`. The disabled-combination error has no property.


## Example `glJournalRequest` Requests

> Below are samples of the data object to be passed into the `glJournalRequest` mutation.
> Ignore the specific values.  No real attempt has been made to determine the actual values expected by Oracle.

### GL Recharges

> Normal recharge using individual GL Segment fields.

```jsonc
{
  // general request tracking information
  "header": {
    "consumerTrackingId": "5A314F00-C308-48FF-BF85-C8AF7FD43199", // unique ID assigned by boundary app
    "consumerReferenceId":  "ORDER_12345", // reference number used to pull multiple requests related to it
    "consumerNotes": "July Order from Xxxxxxx", // free-form description to include in later status checks
    "boundaryApplicationName": "My Boundary App" // name of the source boundary application
  },
  "payload": {
    "journalSourceName": "UCD Your Journal Source", // Assigned journal source ID from the Finance department
    "journalCategoryName": "UCD Recharge", // Allowed journal category name for the types of expenses
    "journalName": "MySystem Recharges for July 2023",
    "journalReference":  "ORDER_12345",
    "accountingDate": "2023-07-31",
    "accountingPeriodName": "Jul-23",
    // Array of accounting lines to post
    "journalLines": [
      {
        "glSegments": {
          "entity": "3110",
          "fund": "13U00",
          "department": "ADIT000",
          "purpose": "68",
          "account": "390000"
        },
        "debitAmount": 100.00,
        "externalSystemIdentifier": "ITEMX"
      },
      {
        "glSegments": {
          "entity": "3110",
          "fund": "13U00",
          "department": "1203456",
          "account": "000060"
        },
        "creditAmount": 100.00,
        "externalSystemIdentifier": "ITEMX"
      }
    ]
  }
}
```

### Use of Segment Strings

```jsonc
{
  // general request tracking information
  "header": {
    "consumerTrackingId": "5A314F00-C308-48FF-BF85-C8AF7FD43199", // unique ID assigned by boundary app
    "consumerReferenceId":  "ORDER_12345", // reference number used to pull multiple requests related to it
    "consumerNotes": "July Order from Xxxxxxx", // free-form description to include in later status checks
    "boundaryApplicationName": "My Boundary App" // name of the source boundary application
  },
  "payload": {
    "journalSourceName": "UCD Your Boundary App", // Assigned journal source ID from the Finance department
    "journalCategoryName": "UCD Recharge", // Allowed journal category name for the types of expenses
    "journalName": "MySystem Recharges for July 2023",
    "journalReference":  "ORDER_12345",
    "accountingDate": "2023-07-31",
    "accountingPeriodName": "Jul-23",
    // Array of accounting lines to post
    "journalLines": [
      {
        "glSegmentString": "3110-13U00-9300531-390000-68-000-0000000000-000000-0000-000000-000000",
        "debitAmount": 100.00,
        "externalSystemIdentifier": "ITEMX"
      },
      {
        "glSegmentString": "3110-13U00-1203456-770000-00-000-0000000000-000000-0000-000000-000000",
        "creditAmount": 100.00,
        "externalSystemIdentifier": "ITEMX"
      }
    ]
  }
}
```

### GL and PPM Expenses

```jsonc
{
  // general request tracking information
  "header": {
    "consumerId": "Boundary_System_Identifier", // assigned identifier of the boundary system
    "consumerTrackingId": "5A314F00-C308-48FF-BF85-C8AF7FD43199", // unique ID assigned by boundary app
    "consumerReferenceId":  "ORDER_12345", // reference number used to pull multiple requests related to it
    "consumerNotes": "July Order from Xxxxxxx", // free-form description to include in later status checks
    "boundaryApplicationName": "My Boundary App" // name of the source boundary application
  },
  "payload": {
    "journalSourceName": "UCD Your Boundary App", // Assigned journal source ID from the Finance department
    "journalCategoryName": "UCD Recharge", // Allowed journal category name for the types of expenses
    "journalName": "MySystem Recharges for July 2023",
    "journalReference":  "ORDER_12345",
    "accountingDate": "2023-07-31",
    "accountingPeriodName": "Jul-23",
    // Array of accounting lines to post
    "journalLines": [
      // recharge to department
      {
        "glSegmentString": "3110-13U00-9300479-390000-68-000-0000000000-000000-0000-000000-000000",
        "debitAmount": 100.00,
        "externalSystemIdentifier": "ITEMX"
      },
      // income to provider
      {
        "glSegmentString": "3110-13U00-9300531-770000-00-000-0000000000-000000-0000-000000-000000",
        "creditAmount": 100.00,
        "externalSystemIdentifier": "ITEMX"
      },
      // income to provider for PPM expense
      {
        "glSegments": {
          "entity": "3110",
          "fund": "13U00",
          "department": "ADIT000",
          "account": "770000"
        },
        "creditAmount": 500.00,
        "externalSystemIdentifier": "ITEMY"
      },
      // expense to managed project
      {
        "ppmSegments": {
          "project":          "GP12345678",
          "task":             "Task 1",
          "organization":     "9300479",
          "expenditureType":  "Lab Equipment"
        },
        "debitAmount": 500.00,
        "externalSystemIdentifier": "ITEMY",
        "ppmComment": "Something meaningful here"
      }
    ]
  }
}
```

### Example `glJournalRequest` Response

> Initial response after submitting request.  Oracle-provided data in the response will not be populated.

```jsonc
{
  "requestStatus": {
    "requestId": "BA77D46E-C610-406E-B426-38939E432968",
    "consumerId": "API_CONSUMER_ID",
    "consumerTrackingId": "5A314F00-C308-48FF-BF85-C8AF7FD43199", // unique ID assigned by boundary app
    "consumerReferenceId":  "ORDER_12345", // reference number used to pull multiple requests related to it
    "consumerNotes": "July Order from Xxxxxxx", // free-form description to include in later status checks
    "boundaryApplicationName": "My Boundary App", // name of the source boundary application
    "operationName": "glJournalRequest",
    "requestDateTime": "2021-07-23T17:00:00-0700",
    "requestStatus": "UNPROCESSED",
    "lastStatusDateTime": "2021-07-23T17:00:00-0700",
    "processedDateTime": null,
    "errorMessages": [],
    "statusRequestPayload": "{ \\"query\\": \\"query { glJournalRequestStatus(requestId:\\\\\\"BA77D46E-C610-406E-B426-38939E432968\\\\\\") { glJournalId requestStatus { requestId consumerId requestTime } }\\"}",
    "actionRequestPayload": "" // too large - would be entire request input
  }
}
```

### Example Raw JSON Payloads

If you don't have a GraphQL client, you can still post to the APIs by wrapping the above request objects in the GraphQL payload wrapper.  An example is below.  The payload goes in the `variables.data` object.  The `operationName` is as shown below and the `query` can be copied.  A sample result when that is used as the query is shown below.

```json
{
    "operationName": "glJournalRequest",
    "variables": {
        "data": {
            "header": {
                "boundaryApplicationName": "TESTING_APP",
                "consumerId": "CONSUMER_ID",
                "consumerReferenceId": "A_UNIQUE_ID",
                "consumerTrackingId": "CONSUMER_ORDER_NBR"
            },
            "payload": {
                "journalSourceName": "UCD Your Boundary App",
                "journalCategoryName": "UCD Recharge",
                "journalDescription": "Journal Description For Oracle",
                "journalName": "Journal Name For Oracle",
                "journalReference": "JournalReference",
                "accountingDate": "2021-09-10",
                "journalLines": [
                    {
                        "glSegments": {
                            "entity": "3110",
                            "fund": "12345",
                            "department": "1234567",
                            "purpose": "68",
                            "account": "700002"
                        },
                        "externalSystemIdentifier": "ORDER123",
                        "debitAmount": 123.45
                    },
                    {
                        "glSegments": {
                            "entity": "3110",
                            "fund": "12345",
                            "department": "1234567",
                            "account": "200001"
                        },
                        "externalSystemIdentifier": "ORDER123",
                        "creditAmount": 123.45
                    }
                ]
            }
        }
    },
    "query": "mutation glJournalRequest($data: GlJournalRequestInput!) {  glJournalRequest(data: $data) {    requestStatus {      requestId      consumerId      requestDateTime      requestStatus      operationName    }   }}"
}
```

#### Sample Response for the Above

Responses are structured like the following.  Successful response data is wrapped by a `data.glJournalRequest` property.  If there are any errors, they are reported in a top-level `errors` property looking like the 2nd response below.

```json
{
    "data": {
        "glJournalRequest": {
            "requestStatus": {
                "requestId": "5c928b62-d729-4fdf-bc10-c313fe28386d",
                "consumerId": "CONSUMER_ID",
                "requestDateTime": "2022-01-20T00:42:38.908Z",
                "requestStatus": "PENDING",
                "operationName": "glJournalRequest"
            },
        }
    }
}
```

```json
{
  "error": {
    "errors": [
      {
        "message": "Variable \"$data\" got invalid value \"Journal Reference\" at \"data.payload.journalReference\"; Expected type \"GlReferenceField25\". Value is not a valid GlReferenceField25. (Journal Reference)  Must match pattern: /^[A-Za-z0-9_-]{0,25}$/",
        "extensions": {
          "code": "BAD_USER_INPUT"
        }
      }
    ]
  }
}
```


## Data Object to Oracle Mapping

> Base Object:                        `GlJournalRequestInput`
> `payload`:                          `GlJournalInput`
> `payload.journalLines`:             `[GlJournalLineInput]`
> `payload.journalLines.glSegments`:  `GlSegmentInput`
> `payload.journalLines.ppmSegments`: `PpmSegmentInput`

### For GL Entry Segment Lines

| GraphQL Property                              | Req? | Oracle FBDI Destination                      | GL_INTERFACE Column   |
| --------------------------------------------- | ---- | -------------------------------------------- | --------------------- |
| **Journal Header Fields**                     |      | ------------------------------------         | --------------------- |
| Constant: `NEW`                               |      | Status Code                                  | STATUS                |
| payload.accountingDate                        |      | Effective Date of Transaction                | ACCOUNTING_DATE       |
| payload.journalSource                         | Yes  | Journal Source                               | USER_JE_SOURCE_NAME   |
| payload.journalCategoryName                   | Yes  | Journal Category                             | USER_JE_CATEGORY_NAME |
| Constant: `USD`                               |      | Currency Code                                | CURRENCY_CODE         |
| Constant: `A`                                 |      | Actual Flag                                  | ACTUAL_FLAG           |
| Computed: `(request date)`                    |      | Journal Entry Creation Date                  | DATE_CREATED          |
| (blank - allow Oracle Default)                |      | REFERENCE1 (Batch Name)                      | REFERENCE1 (100)      |
| (blank - allow Oracle Default)                |      | REFERENCE2 (Batch Description)               | REFERENCE2 (240)      |
| payload.journalName                           | Yes  | REFERENCE4 (Journal Entry Name)              | REFERENCE4 (100)      |
| payload.journalDescription                    |      | REFERENCE5 (Journal Entry Description)       | REFERENCE5 (240)      |
| payload.journalReference                      | Yes  | REFERENCE6 (Journal Entry Reference)         | REFERENCE6 (100)      |
| payload.accountingPeriodName                  |      | Period Name                                  | PERIOD_NAME           |
| Constant: `UCD Primary Ledger`                |      | Ledger Name                                  | LEDGER_NAME           |
| **Journal Lines Fields**                      |      | ------------------------------------         | --------------------- |
| payload.journalLines.glSegments.entity        | Yes  | Segment1                                     | SEGMENT1              |
| payload.journalLines.glSegments.fund          | Yes  | Segment2                                     | SEGMENT2              |
| payload.journalLines.glSegments.department    | Yes  | Segment3                                     | SEGMENT3              |
| payload.journalLines.glSegments.account       | Yes  | Segment4                                     | SEGMENT4              |
| payload.journalLines.glSegments.purpose       |      | Segment5                                     | SEGMENT5              |
| payload.journalLines.glSegments.program       |      | Segment6                                     | SEGMENT6              |
| payload.journalLines.glSegments.project       |      | Segment7                                     | SEGMENT7              |
| payload.journalLines.glSegments.activity      |      | Segment8                                     | SEGMENT8              |
| Constant: `0000`                              |      | Segment9                                     | SEGMENT9              |
| Constant: `000000`                            |      | Segment10                                    | SEGMENT10             |
| Constant: `000000`                            |      | Segment11                                    | SEGMENT11             |
| payload.journalLines.debitAmount              | ***  | Entered Debit Amount                         | ENTERED_DR            |
| payload.journalLines.creditAmount             | ***  | Entered Credit Amount                        | ENTERED_CR            |
| Constant: `UCD RECHARGES`                     |      | Attribute Category                           | ATTRIBUTE_CATEGORY    |
| payload.journalLines.externalSystemIdentifier | Yes  | ATTRIBUTE1 Value for Journal Entry Line DFF  | ATTRIBUTE1 (10)       |
| payload.journalLines.externalSystemReference  |      | ATTRIBUTE2 Value for Journal Entry Line DFF  | ATTRIBUTE2 (25)       |
| Constant: **TBD**                             |      | REFERENCE10 (Journal Entry Line Description) | REFERENCE10 (240)     |

### Property Lookup Validations

| GraphQL Property                           | Local Data Object      | Local Data Object Property |
| ------------------------------------------ | ---------------------- | -------------------------- |
| payload.accountingPeriodName               | GlAccountingPeriod     | name                       |
| payload.journalSource                      | GlJournalSource        | name                       |
| payload.journalCategoryName                | GlJournalCategory      | name                       |
| payload.journalLines.glSegments.entity     | ErpEntity              | code                       |
| payload.journalLines.glSegments.fund       | ErpFund                | code                       |
| payload.journalLines.glSegments.department | ErpFinancialDepartment | code                       |
| payload.journalLines.glSegments.account    | ErpAccount             | code                       |
| payload.journalLines.glSegments.purpose    | ErpPurpose             | code                       |
| payload.journalLines.glSegments.program    | ErpProgram             | code                       |
| payload.journalLines.glSegments.project    | ErpProject             | code                       |
| payload.journalLines.glSegments.activity   | ErpActivity            | code                       |

### For PPM Costing Segment Lines

> where limits noted, values should be trimmed to the given length

| GraphQL Property                                        | Req? | Oracle FBDI Destination                    | PJC_TXN_XFACE_STAGE_ALL_MISC Column |
| ------------------------------------------------------- | ---- | ------------------------------------------ | ----------------------------------- |
| Constant: `MISCELLANEOUS`                               |      | Transaction Type                           | TRANSACTION_TYPE                    |
| Constant: `UCD Business Unit` / `UCD CGA Business Unit` |      | Business Unit Name                         | BUSINESS_UNIT                       |
| Constant: `UCD Miscellaneous Costs`                     |      | Third-Party Application Transaction Source | USER_TRANSACTION_SOURCE             |
| Constant: `Unaccounted External Transactions`           |      | Document Name                              | DOCUMENT_NAME                       |
| payload.journalSource                                   |      | Document Entry                             | DOC_ENTRY_NAME                      |
| _Calculated: see below_                                 | Yes  | Expenditure Batch                          | BATCH_NAME (200)                    |
| _Calculated: see below_                                 | Yes  | Batch Description                          | BATCH_DESCRIPTION (250)             |
| payload.accountingDate                                  |      | Expenditure Item Date                      | EXPENDITURE_ITEM_DATE               |
| payload.journalLines.ppmSegments.project                |      | Project Number                             | PROJECT_NUMBER (10)                 |
| payload.journalLines.ppmSegments.task                   |      | Task Number                                | TASK_NUMBER (100)                   |
| payload.journalLines.ppmSegments.expenditureType (name) |      | Expenditure Type                           | EXPENDITURE_TYPE (240)              |
| payload.journalLines.ppmSegments.organization (name)    |      | Expenditure Organization                   | ORGANIZATION_NAME (240)             |
| payload.journalLines.ppmSegments.award                  |      | Contract Number                            | CONTRACT_NUMBER                     |
| payload.journalLines.ppmSegments.fundingSource          |      | Funding Source Number                      | FUNDING_SOURCE_NUMBER               |
| payload.journalLines.debitAmount                        | ***  | Quantity                                   | QUANTITY                            |
| payload.journalLines.creditAmount                       | ***  | Quantity                                   | QUANTITY                            |
| Constant: `DOLLARS`                                     |      | Unit of Measure Code                       | UNIT_OF_MEASURE_NAME                |
| payload.journalLines.ppmComment                         | Yes  | Expenditure Item Comment                   | EXPENDITURE_COMMENT (240)           |
| _Calculated: see below_                                 | Yes  | Original Transaction Reference             | ORIG_TRANSACTION_REFERENCE (120)    |
| Constant: `USD`                                         |      | Transaction Currency Code                  | DENOM_CURRENCY_CODE                 |
| payload.journalLines.debitAmount                        | ***  | Raw Cost in Transaction Currency           | DENOM_RAW_COST                      |
| payload.journalLines.creditAmount                       | ***  | Raw Cost in Transaction Currency           | DENOM_RAW_COST                      |
| (empty)                                                 |      | Billable                                   | BILLABLE_FLAG                       |
| (empty)                                                 |      | Capitalizable                              | CAPITALIZABLE_FLAG                  |
| Constant: `PJC_All`                                     |      | Context Category                           | CONTEXT_CATEGORY                    |

* **Destination: Expenditure Batch (batch name)**
  * We want to ensure each batch is unique for tracking purposes.
  * Replace spaces in the journal name below with underscores.
  * The date should be the date of the request processing, not the accounting date from the payload.
  * `${payload.journalName}_yyyymmddhhmmss`
* **Destination: Batch Description**
  * `${payload.journalReference} ${payload.journalDescription}`
* **Destination: Original Transaction Reference**
  * This must be unique across all time within the transaction source (which is hard-coded, not per source).  To prevent conflicts between fed transactions (both within and between boundary systems), we will compute a unique value based on provided input.
  * In the journal source name below, replace spaces with underscores.
  * The date should be the date of the request processing, not the accounting date from the payload.
  * `header.consumerTrackingId` is supposed to be unique across all requests from a journal source.  The API server will enforce this.
  * `LineNumber` is the number of the line within the source request `journalLines` array.
  * `${payload.journalSource}-${header.consumerTrackingId}-${LineNumber}-${payload.journalLines.externalSystemIdentifier}-${payload.journalLines.externalSystemReference}`

### Property Lookup Validations

| GraphQL Property                                 | Local Data Object          | Local Data Object Property |
| ------------------------------------------------ | -------------------------- | -------------------------- |
| payload.journalLines.ppmSegments.project         | PpmProject                 | projectNumber              |
| payload.journalLines.ppmSegments.task            | PpmTask                    | taskNumber                 |
| payload.journalLines.ppmSegments.expenditureType | PpmExpenditureType         | name                       |
| payload.journalLines.ppmSegments.organization    | PpmExpenditureOrganization | name                       |
| payload.journalLines.ppmSegments.award           | PpmAward                   | awardNumber                |
| payload.journalLines.ppmSegments.fundingSource   | PpmFundingSource           | fundSourceNumber           |


## Testing Scenarios

> To Be Expanded: dump format at present

* **Assumption: API Call is correctly structured as a GraphQL call and properly referenced a named operation.**
* **Assumption: User has authenticated and their authorization roles have been retrieved from Grouper.**

1. Request Validations

   1. Improperly formatted input data is rejected with a GraphQL Error.
   2. Request is not processed if the user does not have authorization to use the operation and are rejected with an appropriate message to the consumer.
   3. Payloads with missing or blank input data are rejected with a GraphQL Error.

2. Request Header Validations

   1. Request is rejected if the consumer ID in the header does not match the authentication information.
   2. Request is rejected if the Journal Source/Category does not match the API Consumer.

3. Journal Header Validations
   1. Journal Lines are present and less than the maximum number allowed.
   2. Accounting date, if present, evaluates to an open GL Accounting Period
   3. Accounting Period, if present, is open
   4. GL Segment Defaults, if given, individually validate.
   5. PPM Segment Defaults, if present, and necessary parent values also provided, validate.

4. Journal Line Validations
   1. Line-Level Validations
      1. Lines with both GL and POET values will fail request validation.
      2. Lines with incomplete GL or POET values (after applying defaults) will fail request validation.
      3. Lines with invalid GL segment values will fail request validation.
      4. Lines with inactive GL segment values (as of the given accounting date) will fail request validation.
      5. Lines using non-leaf (lowest level) GL segment values will fail request validation.
      6. Lines with invalid PPM segment values (or relationships between PPM segments) will fail request validation.
      7. Lines using non-leaf (lowest level) PPM Task values will fail request validation.
      8. Lines violating the mapped CVRs will fail request validation.
      9. Lines using GL segment values not allowed for boundary system integrations will fail request validation.
      10. PPM Costs must fall within the project, task, and expenditure organization start and end dates.
   2. Line-Aggregate Validations
      1. Journal lines (GL/PPM combined) must balance to zero.
      2. Total debits on journal must not exceed...?

5. Upon any validation failure:
   1. GraphQL-level failures will report errors in an error property per the GraphQL specification.
   2. Application validations will return the appropriate response for the operation with the `requestStatus` property populated with `errorMessages`.
   3. No request will be saved to the action request tracking database.

6. Behaviors (once all validations passed)
   1. When GL and PPM lines are present.  And PPM Line debits do not equal credits, then offsetting GL entries are created for each PPM line using the defined GL-PPM clearing account.
   2. The request will be stored to a tracking table.  A separate process is responsible for picking it up and processing it for Oracle.
