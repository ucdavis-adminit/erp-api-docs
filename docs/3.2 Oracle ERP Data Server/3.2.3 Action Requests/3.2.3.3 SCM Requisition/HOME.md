# 3.2.3.3 SCM Requisition

<!--BREAK-->
### Action Request: `ScmPurchaseRequisition`

#### Overview

This request lets a boundary application create a purchase requisition in Oracle Financials (Aggie Enterprise). Each call carries one requisition. The header names the supplier, requester and description. Each line describes something being bought, and each line's distributions say which chartstrings pay for it.

The API validates the payload against a local copy of Oracle data before accepting it. Accepted requests are stored and later picked up by the integration platform, which submits them to Oracle. The response tells you whether the request was accepted and, if not, lists every validation error found.

The correct chartstring, supplier and purchasing category for a given purchase are business decisions outside this documentation. This API checks that the values you send are valid in Oracle and usable on a requisition. The lookup operations listed below can help you build a payload that will pass.

See [Validations](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.3%20SCM%20Requisition/HOME?id=scmpurchaserequisition-api-validations) for the full list of checks, including the values the API changes on your behalf before submission.

#### Access Controls

* `scmPurchaseRequisitionCreate` and the two status queries require the `erp:writer-requisition` role.
* `scmPurchaseRequisitionByNumber` and `scmPurchaseRequisitionSearch` require the `erp:reader-requisition` role. Nested objects on those results (supplier, location, users) need their own read roles.

The mutation runs its supplier, user and chartstring checks internally, so it needs no other roles. The lookup operations below have their own role requirements if you want to use them while building payloads.

#### Basic Use

1. Call `scmPurchaseRequisitionCreate` with a `ScmPurchaseRequisitionRequestInput` payload.
2. The GraphQL server checks the structure, required fields, formats and maximum lengths. Problems here come back in the standard GraphQL `errors` array.
3. The API server runs the requisition-specific validations against a local copy of Oracle data.
4. If any validation fails, the response has `requestStatus.requestStatus = REJECTED` and the errors are in `validationResults`. Nothing is saved. Fix the payload and submit again with the same `consumerTrackingId`.
5. If validation passes, the request is saved with status `PENDING` and the response includes a `requestId`.
6. Later, call `scmPurchaseRequisitionRequestStatus` with the `requestId` (or `scmPurchaseRequisitionRequestStatusByConsumerTracking` with your tracking ID) to see whether Oracle accepted the requisition.

Two header flags behave specially on this request:

* `validateOnly: true` runs every validation and returns `VALIDATED` when the payload passes. The request isn't saved or sent to Oracle, and the tracking ID stays available.
* `batchRequest` is not supported. The server sets it to `false` whatever you send.

#### Operations

##### `scmPurchaseRequisitionCreate`

> Validates a purchase requisition and, if it passes, saves it for submission to Oracle. Returns the request status and any validation errors.

* **Parameters**
  * `data : ScmPurchaseRequisitionRequestInput!`
* **Returns**
  * `ScmPurchaseRequisitionRequestStatusOutput!`

##### `scmPurchaseRequisitionRequestStatus`

> Gets the status of a previously submitted request by the API-assigned request ID.

* **Parameters**
  * `requestId : UUID!`
* **Returns**
  * `ScmPurchaseRequisitionRequestStatusOutput`

##### `scmPurchaseRequisitionRequestStatusByConsumerTracking`

> Gets the status of a previously submitted request by the `consumerTrackingId` you sent in the header.

* **Parameters**
  * `consumerTrackingId : String!`
* **Returns**
  * `ScmPurchaseRequisitionRequestStatusOutput`

##### `scmPurchaseRequisitionByNumber`

> Gets a requisition from the Oracle data extract by its Oracle requisition number (e.g., `REQ00001446`). Use this after processing completes to see the requisition as Oracle holds it.

* **Parameters**
  * `requisitionNumber : NonEmptyTrimmedString64!`
* **Returns**
  * `ScmPurchaseRequisition`

##### `scmPurchaseRequisitionSearch`

> Searches requisitions in the Oracle data extract. Filters include requisition number, supplier number, supplier site, preparer email, description, submission date, last update date and interface source code.

* **Parameters**
  * `filter : ScmPurchaseRequisitionFilterInput!`
* **Returns**
  * `ScmPurchaseRequisitionSearchResults!`

#### Supporting Lookup Operations

Most rejected requisitions fail on a value that doesn't match Oracle exactly. These operations return the values the validator compares against. All matches are exact and case-sensitive.

| What you need                         | Operation(s)                                                | Role                  |
| ------------------------------------- | ----------------------------------------------------------- | --------------------- |
| Supplier and its sites                | `scmSupplierByNumber`, `scmSupplierSearch`                  | `erp:reader-supplier` |
| Agreements for a supplier             | `scmAgreement`, `scmAgreementBySupplier`, `scmAgreementSearch` | `erp:reader-supplier` |
| Purchasing category names             | `scmPurchasingCategoryByName`, `scmPurchasingCategorySearch` | `erp:reader-refdata`  |
| Unit of measure names                 | `erpUnitOfMeasureByName`, `erpUnitOfMeasureSearch`          | `erp:reader-refdata`  |
| Deliver-to locations                  | `erpInstitutionLocationByCode`, `erpInstitutionLocationSearch` (filter `deliverySite: true`) | `erp:reader-refdata`  |
| Requester user record                 | `erpUser`, `erpUserSearch`                                  | `erp:reader-refdata`  |
| Requester's Oracle role               | `erpUserRoleByUserIdAndRole`                                | `erp:reader-role`     |
| GL and PPM chartstrings               | `glValidateChartSegments`, `glValidateChartstring`, `ppmSegmentsValidate` | See the GL Journal docs |

The GL and PPM chartstring lookups are described in the [GL Journal summary](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=supporting-operations).

#### Related Lookup Objects

* **Supply chain**
  * `ScmSupplier`, `ScmSupplierSite`
  * `ScmAgreement`
  * `ScmPurchasingCategory`
* **Reference data**
  * `ErpUnitOfMeasure`
  * `ErpInstitutionLocation`
  * `ErpUser`, `ErpUserRole`
* **Chartstrings**
  * GL: `ErpEntity`, `ErpFund`, `ErpFinancialDepartment`, `ErpAccount`, `ErpPurpose`, `ErpProgram`, `ErpProject`, `ErpActivity`
  * PPM: `PpmProject`, `PpmTask`, `PpmOrganization`, `PpmExpenditureType`, `PpmAward`, `PpmFundingSource`


## Request Object Data Types

> Objects passed when calling `scmPurchaseRequisitionCreate`.

* Main Object: `ScmPurchaseRequisitionRequestInput`

| Property Name | GraphQL Type                                                               | Notes                                          |
| ------------- | -------------------------------------------------------------------------- | ---------------------------------------------- |
| header        | [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)! | Header information required on all action requests. |
| payload       | `ScmPurchaseRequisitionInput`!                                             | The requisition to create. See below.          |

* Child Request Objects:
  * [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)
  * `ScmPurchaseRequisitionLineInput`
    * `ScmPurchaseRequisitionDistributionInput`
      * [`GlSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=glsegmentinput)
      * [`PpmSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=ppmsegmentinput)

### Response Objects

* `ScmPurchaseRequisitionRequestStatusOutput`
  * Child Objects:
    * [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)
    * [`ProcessingResult`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=data-object-processingresult)
    * [`ValidationResponse`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=validationresponse)

### Object Properties

> Object properties are for general documentation only. The definitive data model is the SDL retrieved from the GraphQL server.

#### `ScmPurchaseRequisitionInput`

| Property Name         | GraphQL Type                         | Notes |
| --------------------- | ------------------------------------ | ----- |
| requisitionSourceName | NonEmptyTrimmedString80!             | Source name assigned to your boundary application by the integration team. Used to look up any consumer-specific settings. |
| supplierNumber        | NonEmptyTrimmedString30!             | Oracle supplier number. Must exist in `ScmSupplier`. |
| supplierSiteCode      | String!                              | Site code belonging to the supplier above (e.g., `PUR-1`). |
| requesterEmailAddress | EmailAddress!                        | Email address of the Oracle user requesting the purchase. Must match the user's email in Oracle exactly, and the user must be active and hold the requester role. See validations. |
| description           | NonEmptyTrimmedString240!            | Description of the requisition. Unsupported characters are replaced with spaces. |
| justification         | NonEmptyTrimmedString1000            | **Deprecated.** Not visible in the Oracle UI and not used. |
| transactionDate       | LocalDate                            | Date used to check that the supplier and supplier site haven't reached their end dates. Defaults to today. |
| agreementNumber       | NonEmptyTrimmedString30              | Optional purchase agreement to order against. Must be open and within its start and end dates. |
| lines                 | `[ScmPurchaseRequisitionLineInput!]!` | One or more requisition lines. See below. |

#### `ScmPurchaseRequisitionLineInput`

> A single item or service being requested. The `lineType` decides which of `quantity`, `unitPrice` and `amount` you may send.

| Property Name          | GraphQL Type                                  | Notes |
| ---------------------- | --------------------------------------------- | ----- |
| lineType               | `ScmPurchaseRequisitionLineType`!             | `Quantity` or `Fixed_Price`. |
| quantity               | NonNegativeFloat                              | **Quantity lines:** required, non-zero. **Fixed_Price lines:** must be omitted. |
| unitPrice              | NonNegativeFloat                              | Price per unit in USD. **Quantity lines:** required, non-zero. **Fixed_Price lines:** must be omitted. |
| amount                 | NonNegativeFloat                              | Line total in USD. **Fixed_Price lines:** required, non-zero. **Quantity lines:** must be omitted. |
| unitOfMeasure          | NonEmptyTrimmedString25                       | Unit of measure **name** (e.g., `Each`), not the 3-character code. Must match `ErpUnitOfMeasure.name`. |
| itemDescription        | NonEmptyTrimmedString240!                     | Description of the goods or services. Unsupported characters are replaced with spaces. |
| noteToBuyer            | NonEmptyTrimmedString1000                     | Note to the buyer who processes the requisition. Unsupported characters are replaced with spaces. |
| purchasingCategoryName | String!                                       | Purchasing category name. Must match `ScmPurchasingCategory.name`. Also decides the GL account or PPM expenditure type used on the distributions. |
| deliveryToLocationCode | NonEmptyTrimmedString60                       | Deliver-to location code. Must match an `ErpInstitutionLocation` code flagged as a delivery site. |
| requestedDeliveryDate  | LocalDate                                     | Date the goods are needed. Must be today or later. Defaults to 7 days from the submission date. |
| supplierItem           | NonEmptyTrimmedString300                      | Supplier's item or part number. Not validated. |
| distributions          | `[ScmPurchaseRequisitionDistributionInput!]!` | How the line's cost is charged. At least one is needed. |

#### `ScmPurchaseRequisitionDistributionInput`

> One chartstring charge for a line. Each distribution must have GL segments or PPM segments, never both.

| Property Name    | GraphQL Type                                                  | Notes |
| ---------------- | ------------------------------------------------------------- | ----- |
| percent          | NonNegativeFloat                                              | Share of the line charged to this distribution. On `Quantity` lines, percentages on a line must total 100. Don't mix with `quantity` on the same line. |
| quantity         | NonNegativeFloat                                              | Units charged to this distribution. On `Quantity` lines, distribution quantities must total the line quantity. Don't mix with `percent` on the same line. |
| amount           | NonNegativeFloat                                              | Accepted and passed through, but not currently validated against the line. |
| glSegments       | [`GlSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=glsegmentinput) | GL chartstring as individual fields. Entity, fund, department and account are required. |
| glSegmentString  | GlSegmentString                                               | GL chartstring as one delimited string with all 11 segments. Can't be sent together with `glSegments`. |
| ppmSegments      | [`PpmSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=ppmsegmentinput) | PPM (POET) chartstring for managed projects. Project, task, organization and expenditure type are required. Leave award and funding source blank; the API derives them. |
| ppmSegmentString | PpmSegmentString                                              | PPM chartstring as one delimited string. If `ppmSegments` is also sent, `ppmSegments` is used. |

#### `ScmPurchaseRequisitionLineType` (enum)

| Value         | Meaning |
| ------------- | ------- |
| `Quantity`    | Priced by quantity × unit price. |
| `Fixed_Price` | A single fixed amount, typically for services. Sent to Oracle as `Fixed Price`. |

#### `ScmPurchaseRequisitionRequestStatusOutput`

> Returned by the create mutation and both status queries.

| Property Name     | Type                                                                        | Notes |
| ----------------- | --------------------------------------------------------------------------- | ----- |
| requestStatus     | [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)!      | Request ID, tracking IDs and current status (`PENDING`, `REJECTED`, `VALIDATED`, `INPROCESS`, `COMPLETE`, `ERROR`, ...). |
| processingResult  | [`ProcessingResult`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=data-object-processingresult)       | Results of the integration jobs that submitted the request to Oracle. Empty until processing starts. |
| validationResults | [`ValidationResponse`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=validationresponse)        | Validation errors. Populated on the create call. `errorMessages` and `messageProperties` line up by index. |

### Read Objects

`ScmPurchaseRequisition` (header) and `ScmRequisitionLine` are returned by `scmPurchaseRequisitionByNumber` and `scmPurchaseRequisitionSearch`. They come from the Oracle extract and have different field names from the input types above (for example `uomCode` on the read side and `unitOfMeasure` on the input side). See the GraphQL schema for their full field lists.


## ScmPurchaseRequisition API Validations

Validation runs in two stages. The GraphQL server checks the payload's shape first; if that fails you get a standard GraphQL `errors` array and no request status. If the shape is fine, the API runs the data checks below against a local copy of Oracle data.

The data checks don't stop at the first problem. Every error found is returned in `validationResults.errorMessages`, with the matching property path at the same index in `validationResults.messageProperties`. Any error rejects the whole request.

### Per GraphQL Data Model and Type Resolvers

> Enforced by the GraphQL parser and the data types in the schema.

* Valid JSON data structure.
* Required fields are present. (See [Data Types](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.3%20SCM%20Requisition/HOME?id=request-object-data-types).)
* `NonEmptyTrimmedString*` fields are non-blank after trimming and within their maximum length (e.g., `description` ≤ 240 characters).
* `requesterEmailAddress` is a well-formed email address.
* `transactionDate` and `requestedDeliveryDate` are `YYYY-MM-DD` dates.
* `quantity`, `unitPrice`, `amount` and `percent` are not negative.
* `lineType` is `Quantity` or `Fixed_Price`.
* `GlSegmentInput` has `entity`, `fund`, `department` and `account`, and every segment matches its format.
* `PpmSegmentInput` has `project`, `task`, `organization` and `expenditureType`.
* `glSegmentString` and `ppmSegmentString` match their delimited formats.

### Request Header Checks

* `boundaryApplicationName` must be provided.
* The consumer ID taken from your API credentials must exist and be enabled. (Any `consumerId` in the header is replaced with the authenticated one.)
* `consumerTrackingId` must not match a request you previously submitted successfully. Rejected and `validateOnly` requests aren't saved, so you can reuse their tracking IDs.

### Defaults Applied Before Validation

* `requestedDeliveryDate`: if omitted on a line, set to 7 days after the submission date.
* `transactionDate`: if omitted, today's date is used for the supplier and supplier site date checks.
* `batchRequest`: always set to `false`. Requisitions aren't batched.
* Consumer settings: the API looks up the mapping for your consumer ID, your `requisitionSourceName` and the category `SCM Requisition`. If the integration team has set [feature flags](/6.X%20Integration%20Platform%20Infrastructure/6.5%20Support%20Tables/6.5.2%20Consumer%20Information/HOME?id=consumer-feature-flags) on that mapping (for example `allow_ppm_project` to allow a PPM project in the GL `project` segment), they relax the matching rules below.

### Data Validation

#### Supplier

* `supplierNumber` must exist in `ScmSupplier`.
* The supplier's end date, if it has one, must not be before the `transactionDate`.
* `supplierSiteCode` must be a site of that supplier.
* The site must be flagged as a purchasing site.
* The site's effective end date, if it has one, must not be before the `transactionDate`.

#### Requester

* `requesterEmailAddress` must match the email address of an `ErpUser` exactly. The match is case-sensitive, so send the address as Oracle stores it.
* That user must be active.
* That user must hold the Oracle role `UCD_PORE_ADVANCED_PROCUREMENT_REQUESTER_JR`.

#### Agreement

Only checked when `agreementNumber` is provided.

* The agreement must exist in `ScmAgreement`.
* Its document status must be `OPEN`.
* Today must be within the agreement's start and end dates.

#### Lines

* At least one line is required.
* No more than 10,000 lines. (The limit is set by the `MAXIMUM_REQUISITION_LINES` server setting. The deployment template defaults it to 1,000.)
* `unitOfMeasure`, if provided, must match an `ErpUnitOfMeasure` **name** exactly (e.g., `Each`).
* `purchasingCategoryName` must match an `ScmPurchasingCategory` name exactly.
* `deliveryToLocationCode`, if provided, must match an `ErpInstitutionLocation` code that is flagged as a delivery site.
* `requestedDeliveryDate` must be today or later.

##### `Quantity` lines

* `quantity` and `unitPrice` are both required and must be greater than zero.
* `amount` must not be provided.
* Distributions may split the line by `percent` or by `quantity`, but no line may mix the two.
* If splitting by `percent`, the percentages on the line must total exactly 100 (compared to three decimal places).
* If splitting by `quantity`, the distribution quantities must total the line `quantity` (compared to five decimal places).
* If no distribution has a `percent` or `quantity`, no split check is run.

##### `Fixed_Price` lines

* `amount` is required and must be greater than zero.
* `quantity` and `unitPrice` must not be provided.
* Distribution `percent` and `quantity` values aren't checked on fixed price lines.
* The line type is sent to Oracle as `Fixed Price`.

#### Distributions

* Each distribution needs either GL segments (`glSegments` or `glSegmentString`) or PPM segments (`ppmSegments` or `ppmSegmentString`).
* A distribution can't have both GL and PPM values, in either format. For example, `glSegmentString` with `ppmSegments` is rejected.
* A distribution can't have both `glSegments` and `glSegmentString`. If any distribution on a line breaks this rule, the other chartstring checks for that line are skipped until it is fixed.
* If `ppmSegments` and `ppmSegmentString` are both sent, `ppmSegments` is used.
* Distribution `amount` isn't checked against the line total.

#### GL Distributions

* The account you send must be an expense account (a descendant of `5XXXXX`). This check runs on the submitted account, before the substitution below.
* If the purchasing category has accounts set up, the API then replaces your account with one of the category's:
  * the category's asset account when the line total is $4,670 or more and the category has one;
  * otherwise the category's default account.
  * The line total is `quantity × unitPrice` for `Quantity` lines and `amount` for `Fixed_Price` lines.
* The resulting segments are then validated with the same GL segment checks, cross-validation rules (CVRs) and boundary application rules as the GL Journal. See [GL Segment Checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=gl-segment-checks). Segment dates are checked against today's date.
* A `project` in GL segments must be a GL-only project, not a PPM managed project, unless your consumer mapping allows it.
* If the 11-segment combination already exists in Oracle and is disabled, the distribution is rejected.

#### PPM Distributions

* If the purchasing category has accounts set up, the API replaces your `expenditureType` with one of the category's:
  * the category's asset expenditure type when the line total is $4,670 or more and the category has one;
  * otherwise the category's standard expenditure type;
  * if neither is set, the category's default GL account code.
* The resulting segments are then validated with the same project, task, organization, expenditure type, award and funding source checks as the GL Journal. See [PPM Segment Checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=ppm-segment-checks). The accounting date for these checks is today.
* Award and funding source are derived from the project for sponsored projects. Leave them blank.
* Once the supplier, requester, line and distribution checks have all passed, each PPM expenditure type must be valid for the line's purchasing category. If it isn't, the API swaps in the first valid expenditure type for that category, in name order. If the category has none, the request is rejected. (The agreement check runs after this step.)

### Values the API Changes Before Submission

The payload sent to Oracle can differ from what you submitted. The stored request (`actionRequestPayload` on the status) shows the final values.

| Field                                                       | Change                                                                                                                                                                                         |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines.requestedDeliveryDate`                               | Set to 7 days out when omitted.                                                                                                                                                                |
| `lines.lineType`                                            | `Fixed_Price` becomes `Fixed Price`.                                                                                                                                                           |
| `lines.distributions.glSegmentString`                       | Parsed into `glSegments`.                                                                                                                                                                      |
| `lines.distributions.ppmSegmentString`                      | Parsed into `ppmSegments`.                                                                                                                                                                     |
| `lines.distributions.glSegments.account`                    | Replaced with the purchasing category's default or asset account.                                                                                                                              |
| `lines.distributions.ppmSegments.expenditureType`           | Replaced with the purchasing category's expenditure type.                                                                                                                                      |
| `description`, `lines.itemDescription`, `lines.noteToBuyer` | Every character other than letters, digits, spaces and `_ + . $ # % -` is replaced with a space. Commas, apostrophes, slashes, parentheses, `&`, `@`, quotes and line breaks are all replaced. |

### Checks Not Performed by the API

Oracle may still reject a requisition that passes the API for these reasons. Any such failure appears in `processingResult` on a later status check.

* `requisitionSourceName` isn't checked against a list of allowed sources.
* The start dates of the supplier and the supplier site aren't checked.
* The agreement isn't checked against the supplier.
* Distribution `amount` isn't compared with the line amount.
* `supplierItem` isn't validated.

### Requisition Error Messages

> Common errors specific to requisitions. GL and PPM chartstring errors are the same as the GL Journal's.

<!-- tells: off -->
| Message                                                                                                                            | Property                                       |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Requisition lines cannot be empty.                                                                                                 | `lines`                                        |
| Requisition lines cannot exceed %d.                                                                                                | `lines.length`                                 |
| Supplier Number (%s) is invalid.                                                                                                   | `ScmPurchaseRequisition.supplierNumber`        |
| The given supplier (%s) is not eligible because the Purchase Order date: %s is not within the supplier active end date.            | `ScmPurchaseRequisition.supplierNumber`        |
| Supplier Site Code (%s) is invalid.                                                                                                | `ScmPurchaseRequisition.supplierSiteCode`      |
| The given supplier site (%s) is not eligible for use on Purchase Order documents.                                                  | `ScmPurchaseRequisition.supplierSiteCode`      |
| The given supplier site (%s) is not eligible because the Purchase Order date: %s is not within the supplier site active end date.  | `ScmPurchaseRequisition.supplierSiteCode`      |
| User (%s) is invalid.                                                                                                              | `requesterEmailAddress`                        |
| User (%s) is inactive                                                                                                              | `requesterEmailAddress`                        |
| Preparers must have the 'UCD_PORE_ADVANCED_PROCUREMENT_REQUESTER_JR' role in oracle to be listed as the preparer on a Requisition. | `requesterEmailAddress`                        |
| %s is an unknown Agreement Number                                                                                                  | `supplierAgreement`                            |
| Agreement status of %s is not eligible for use on new requisitions.                                                                | `supplierAgreementDocumentStatus`              |
| Agreement ended on %s. It may not be used on new requisitions.                                                                     | `supplierAgreementDate`                        |
| Unit of measure (%s) is not valid.                                                                                                 | `lines.unitOfMeasure`                          |
| Purchasing category (%s) is not valid.                                                                                             | `lines.purchasingCategoryName`                 |
| Delivery location code (%s) is not valid.                                                                                          | `lines[n].deliveryToLocationCode`              |
| Delivery dates must be on or after today's date.                                                                                   | `lines[n].requestedDeliveryDate`               |
| LineType (%s) for line #%s is not valid, must be either 'Quantity' or 'Fixed_Price'.                                               | `lines.lineType`                               |
| Line #%s has lineType 'Quantity', which must include values for (quantity) and (unitPrice).                                        | `lines.lineType`                               |
| Line #%s has lineType 'Quantity', which must not include a value for (amount) field.                                               | `lines.lineType`                               |
| Line #%s has lineType 'Fixed_Price', which must include an (amount) value.                                                         | `lines.lineType`                               |
| Line #%s has lineType 'Fixed_Price', which must not include values for (quantity) or (unitPrice) fields.                           | `lines.lineType`                               |
| Line %d: Cannot have both Quantity and Percent on the distributions.                                                               | `lines.quantity`                               |
| Line %d: Total Quantity on distributions must equal Line Quantity.                                                                 | `lines.quantity`                               |
| Line %d: Distribution Percentages must total to 100.                                                                               | `lines.percent`                                |
| Line #%d, Distribution #%d has both glSegments and glSegmentString, which is not allowed.                                          | `lines.distributions`                          |
| Line #%d, Distribution #%d has both GL and PPM segment values, which is not allowed.                                               | `lines[n].distributions[n]`                    |
| You must provide exactly one of glSegments or ppmSegments                                                                          | `lines`                                        |
| Requisition requests must use an expense account. %s is not an expense account                                                     | `lines[n].distributions[n].glSegments.account` |
| Expenditure Type (%s) is not valid for purchasing Category (%s).                                                                   | `lines.purchasingCategoryName`                 |
<!-- tells: on -->

Line and distribution numbers in messages start at 1. The `[n]` indexes in property paths start at 0, so `lines[0].distributions[1]` is the second distribution on the first line. GL and PPM chartstring errors use the same paths, for example `lines[0].distributions[1].glSegments.fund`.


#### Data Object to Oracle Mapping

> Base Object:                               `ScmPurchaseRequisitionRequestInput`
> `payload`:                                 `ScmPurchaseRequisitionInput`
> `payload.lines`:                           `[ScmPurchaseRequisitionLineInput]`
> `payload.lines.distributions`:             `[ScmPurchaseRequisitionDistributionInput]`
> `payload.lines.distributions.glSegments`:  `GlSegmentInput`
> `payload.lines.distributions.ppmSegments`: `PpmSegmentInput`

* [Oracle Requisition Documentation](https://docs.oracle.com/en/cloud/saas/procurement/21c/fapra/api-purchase-requisitions.html)
* [Table: POR_REQ_HEADERS_INTERFACE_ALL](https://docs.oracle.com/en/cloud/saas/procurement/21c/oedmp/self-service-procurement.html#porreqheadersinterfaceall-5884)
* [Table: POR_REQ_LINES_INTERFACE_ALL](https://docs.oracle.com/en/cloud/saas/procurement/21c/oedmp/self-service-procurement.html#porreqheadersinterfaceall-5884)
* [Table: POR_REQ_DISTS_INTERFACE_ALL](https://docs.oracle.com/en/cloud/saas/procurement/21c/oedmp/self-service-procurement.html#porreqdistsinterfaceall-25349)

The GraphQL property names and the "Req?" column match the current schema. The Oracle column assignments are carried over from the original design and are applied by the integration platform, not this API server. Rows with a blank column haven't been documented yet.

| GraphQL Property                                     | Req? | Description                                                                                                                            | Oracle Column                   |
| ---------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Purchase Requisition Header Fields**               |      |                                                                                                                                        | `POR_REQ_HEADERS_INTERFACE_ALL` |
| payload.requisitionSourceName                        | Yes  | Centrally assigned source name for your boundary application                                                                           | INTERFACE_SOURCE_CODE (TBC)     |
| payload.supplierNumber                               | Yes  | Supplier number                                                                                                                        |                                 |
| payload.supplierSiteCode                             | Yes  | Supplier site code                                                                                                                     |                                 |
| payload.requesterEmailAddress                        | Yes  | Email address of the Oracle user requesting the purchase                                                                               |                                 |
| payload.description                                  | Yes  | Description of the requisition                                                                                                         | DESCRIPTION                     |
| payload.justification                                |      | Deprecated. Not used.                                                                                                                  | JUSTIFICATION                   |
| payload.transactionDate                              |      | Transaction date (defaults to today)                                                                                                   | CREATION_DATE                   |
| payload.agreementNumber                              |      | Purchase agreement to order against                                                                                                    |                                 |
| **Purchase Requisition Line Fields**                 |      |                                                                                                                                        | `POR_REQ_LINES_INTERFACE_ALL`   |
| payload.lines.lineType                               | Yes  | `Quantity` or `Fixed Price` (converted from `Fixed_Price`)                                                                             |                                 |
| payload.lines.itemDescription                        | Yes  | Description of the goods or services being purchased                                                                                   | ITEM_DESCRIPTION                |
| payload.lines.quantity                               | ***  | Quantity ordered (`Quantity` lines only)                                                                                               | QUANTITY                        |
| payload.lines.unitPrice                              | ***  | Unit price in USD (`Quantity` lines only)                                                                                              |                                 |
| payload.lines.amount                                 | ***  | Line amount in USD (`Fixed_Price` lines only)                                                                                          | AMOUNT                          |
| payload.lines.unitOfMeasure                          |      | Unit of measure name                                                                                                                   | UOM_CODE                        |
| payload.lines.purchasingCategoryName                 | Yes  | Name of the purchasing category that classifies the purchase                                                                           | CATEGORY_NAME                   |
| payload.lines.requestedDeliveryDate                  |      | Date by which the item is needed (defaults to 7 days out)                                                                              | REQUESTED_DELIVERY_DATE         |
| payload.lines.deliveryToLocationCode                 |      | Code of the final location where the goods should be delivered                                                                         | DELIVER_TO_LOCATION_CODE        |
| payload.lines.noteToBuyer                            |      | Note to the buyer                                                                                                                      |                                 |
| payload.lines.supplierItem                           |      | Supplier's item number                                                                                                                 |                                 |
| Constant: `USD`                                      |      | Currency code                                                                                                                          | CURRENCY_CODE                   |
| **Purchase Requisition Line Distribution Fields**    |      |                                                                                                                                        | `POR_REQ_DISTS_INTERFACE_ALL`   |
| payload.lines.distributions.amount                   |      | Distribution amount                                                                                                                    | AMOUNT                          |
| payload.lines.distributions.percent                  | ***  | Distribution percent                                                                                                                   | PERCENT                         |
| payload.lines.distributions.quantity                 | ***  | Distribution quantity                                                                                                                  | DISTRIBUTION_QUANTITY           |
| payload.lines.distributions.glSegments.entity        | Yes  | Accounting Flexfield Segment 1                                                                                                         | SEGMENT1                        |
| payload.lines.distributions.glSegments.fund          | Yes  | Accounting Flexfield Segment 2                                                                                                         | SEGMENT2                        |
| payload.lines.distributions.glSegments.department    | Yes  | Accounting Flexfield Segment 3                                                                                                         | SEGMENT3                        |
| payload.lines.distributions.glSegments.account       | Yes  | Accounting Flexfield Segment 4 (replaced by the purchasing category's account)                                                         | SEGMENT4                        |
| payload.lines.distributions.glSegments.purpose       |      | Accounting Flexfield Segment 5                                                                                                         | SEGMENT5                        |
| payload.lines.distributions.glSegments.program       |      | Accounting Flexfield Segment 6                                                                                                         | SEGMENT6                        |
| payload.lines.distributions.glSegments.project       |      | Accounting Flexfield Segment 7                                                                                                         | SEGMENT7                        |
| payload.lines.distributions.glSegments.activity      |      | Accounting Flexfield Segment 8                                                                                                         | SEGMENT8                        |
| Constant: `0000`                                     |      | Accounting Flexfield Segment 9                                                                                                         | SEGMENT9                        |
| Constant: `000000`                                   |      | Accounting Flexfield Segment 10                                                                                                        | SEGMENT10                       |
| Constant: `000000`                                   |      | Accounting Flexfield Segment 11                                                                                                        | SEGMENT11                       |
| payload.lines.distributions.ppmSegments.project      | Yes  | Managed project number                                                                                                                 | PJC_PROJECT_NAME                |
| payload.lines.distributions.ppmSegments.task         | Yes  | Task number. Must belong to the project and be chargeable.                                                                             |                                 |
| payload.lines.distributions.ppmSegments.organization | Yes  | Organization incurring the expense                                                                                                     | PJC_ORGANIZATION_NAME           |
| payload.lines.distributions.ppmSegments.expenditureType | Yes | Type of expense (replaced by the purchasing category's expenditure type)                                                            | PJC_EXPENDITURE_TYPE_NAME       |
| payload.lines.distributions.ppmSegments.award        |      | Derived from the project for sponsored projects                                                                                        |                                 |
| payload.lines.distributions.ppmSegments.fundingSource |     | Derived from the project for sponsored projects                                                                                        |                                 |

* `***` on line fields: required or forbidden depending on `lineType`. See [Validations](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.3%20SCM%20Requisition/HOME?id=scmpurchaserequisition-api-validations).
* `***` on distribution fields: on `Quantity` lines, use `percent` or `quantity` to split the line, not both.
* `glSegmentString` and `ppmSegmentString` are parsed into `glSegments` and `ppmSegments` before mapping.
* Award and funding source are derived from the project. Organization must be provided.

##### Property Lookup Validations

| GraphQL Property                                        | Local Data Object      | Local Data Object Property |
| ------------------------------------------------------- | ---------------------- | -------------------------- |
| payload.supplierNumber                                  | ScmSupplier            | supplierNumber             |
| payload.supplierSiteCode                                | ScmSupplierSite        | supplierSiteCode           |
| payload.requesterEmailAddress                           | ErpUser                | email                      |
| payload.agreementNumber                                 | ScmAgreement           | agreementNumber            |
| payload.lines.unitOfMeasure                             | ErpUnitOfMeasure       | name                       |
| payload.lines.purchasingCategoryName                    | ScmPurchasingCategory  | name                       |
| payload.lines.deliveryToLocationCode                    | ErpInstitutionLocation | locationCode (and `deliverySite`) |
| payload.lines.distributions.glSegments.entity           | ErpEntity              | code                       |
| payload.lines.distributions.glSegments.fund             | ErpFund                | code                       |
| payload.lines.distributions.glSegments.department       | ErpFinancialDepartment | code                       |
| payload.lines.distributions.glSegments.account          | ErpAccount             | code                       |
| payload.lines.distributions.glSegments.purpose          | ErpPurpose             | code                       |
| payload.lines.distributions.glSegments.program          | ErpProgram             | code                       |
| payload.lines.distributions.glSegments.project          | ErpProject             | code                       |
| payload.lines.distributions.glSegments.activity         | ErpActivity            | code                       |
| payload.lines.distributions.ppmSegments.project         | PpmProject             | projectNumber              |
| payload.lines.distributions.ppmSegments.task            | PpmTask                | taskNumber                 |
| payload.lines.distributions.ppmSegments.organization    | PpmOrganization        | code                       |
| payload.lines.distributions.ppmSegments.expenditureType | PpmExpenditureType     | code                       |
| payload.lines.distributions.ppmSegments.award           | PpmAward               | ppmAwardNumber             |
| payload.lines.distributions.ppmSegments.fundingSource   | PpmFundingSource       | fundingSourceNumber        |


## Example `scmPurchaseRequisitionCreate` Requests

> Below are samples of the `data` argument passed to the `scmPurchaseRequisitionCreate` mutation.
> The supplier, category, location and chartstring values are illustrative. Look up real values with the operations listed in the summary before using them.

### Quantity line charged to two GL chartstrings

> One line of 10 items split 60/40 by percent. The account sent must be an expense account; the API replaces it with the purchasing category's account.

```jsonc
{
  "header": {
    "consumerTrackingId": "5A314F00-C308-48FF-BF85-C8AF7FD43199", // unique per request
    "consumerReferenceId": "ORDER_12345",                       // your source record
    "consumerNotes": "Scanner order for ADIT",
    "boundaryApplicationName": "My Boundary App"
  },
  "payload": {
    "requisitionSourceName": "UCD MY BOUNDARY APP", // assigned by the integration team
    "requesterEmailAddress": "jdoe@ucdavis.edu",    // Oracle user with the requester role
    "description": "Scanners for front office",
    "supplierNumber": "467884",
    "supplierSiteCode": "PUR-1",
    "lines": [
      {
        "lineType": "Quantity",
        "quantity": 10,
        "unitPrice": 123.45,
        "unitOfMeasure": "Each",                                // UOM name, not code
        "itemDescription": "Document scanner model 100",
        "purchasingCategoryName": "Packaging materials and supplies",
        "deliveryToLocationCode": "Pritchard VMTH 1041 (1200 Vet Med Mall)",
        "requestedDeliveryDate": "2027-01-15",                  // today or later
        "noteToBuyer": "Please ship together",
        "distributions": [
          {
            "percent": 60,
            "glSegments": {
              "entity": "3110",
              "fund": "13U00",
              "department": "ADIT000",
              "account": "770000",
              "purpose": "68"
            }
          },
          {
            "percent": 40,
            "glSegmentString": "3110-13U00-ADIT000-770000-68-000-0000000000-000000-0000-000000-000000"
          }
        ]
      }
    ]
  }
}
```

### Quantity line split by quantity

> Distribution quantities must add up to the line quantity. Don't mix `quantity` and `percent` on one line.

```jsonc
{
  "lineType": "Quantity",
  "quantity": 3,
  "unitPrice": 23.45,
  "unitOfMeasure": "Each",
  "itemDescription": "Stock pot",
  "purchasingCategoryName": "Packaging materials and supplies",
  "distributions": [
    { "quantity": 2, "glSegmentString": "3110-13U00-ADIT000-770000-68-000-0000000000-000000-0000-000000-000000" },
    { "quantity": 1, "glSegmentString": "3110-13U00-ADIT000-770000-68-000-0000000000-000000-0000-000000-000000" }
  ]
}
```

### Fixed price line charged to a managed project (PPM)

> Fixed price lines take `amount` only. Leave award and funding source out; they're derived from the project. The expenditure type is replaced with the purchasing category's.

```jsonc
{
  "lineType": "Fixed_Price",
  "amount": 2500.00,
  "itemDescription": "Equipment calibration service",
  "purchasingCategoryName": "Packaging materials and supplies",
  "distributions": [
    {
      "ppmSegments": {
        "project": "K30ABC1234",     // managed project number
        "task": "TASK01",            // chargeable task on that project
        "organization": "ADIT000",
        "expenditureType": "770000"
      }
    }
  ]
}
```

### Validate without submitting

> Add `validateOnly` to the header. A clean payload returns `VALIDATED`, nothing is saved, and the tracking ID can be reused for the real submission.

```jsonc
"header": {
  "consumerTrackingId": "5A314F00-C308-48FF-BF85-C8AF7FD43199",
  "consumerReferenceId": "ORDER_12345",
  "boundaryApplicationName": "My Boundary App",
  "validateOnly": true
}
```

### Mutation and selection set

```graphql
mutation CreateRequisition($data: ScmPurchaseRequisitionRequestInput!) {
  scmPurchaseRequisitionCreate(data: $data) {
    requestStatus { requestId consumerTrackingId requestStatus requestDateTime }
    validationResults { valid errorMessages messageProperties }
  }
}
```

### Rejected response

```jsonc
{
  "data": {
    "scmPurchaseRequisitionCreate": {
      "requestStatus": {
        "requestId": "1d0e8a7e-0c55-4b8e-9a39-0b7f1c2d3e4f",
        "consumerTrackingId": "5A314F00-C308-48FF-BF85-C8AF7FD43199",
        "requestStatus": "REJECTED",
        "requestDateTime": "2026-12-08T21:46:00.000Z"
      },
      "validationResults": {
        "valid": false,
        "errorMessages": [
          "Unit of measure (EA) is not valid.",
          "Delivery dates must be on or after today's date."
        ],
        "messageProperties": [
          "lines.unitOfMeasure",
          "lines.deliveryDate"
        ]
      }
    }
  }
}
```

### Checking status later

```graphql
query RequisitionStatus {
  scmPurchaseRequisitionRequestStatus(requestId: "1d0e8a7e-0c55-4b8e-9a39-0b7f1c2d3e4f") {
    requestStatus { requestId requestStatus lastStatusDateTime processedDateTime errorMessages }
    processingResult {
      status
      processedDateTime
      errorMessages
      hasWarnings
      warningMessages
      jobs { jobId jobStatus failedRecords completedDateTime }
    }
  }
}
```
