# 3.2.3.4 AR Invoice

<!--BREAK-->
### Action Request: `ArInvoice`

#### Overview

This request allows the submitting boundary application to create a receivables invoice in the Oracle Financials system. It accepts the provided data for a single invoice and runs validation prior to storing it for processing by the integration platform.

Some key AR values will need to be known ahead of time, but will be provided to you or available from the API:

* `consumerId`: API consumer ID, provided to you
* `boundaryApplicationName`: Name of your boundary application, provided to you
* `batchSourceName`: Name of your AR batch source, provided to you
* `transactionTypeName`: Transaction type, provided to you
* `customerAccountNumber`: Unique customer number from the ERP system, provided to you, or searchable via API
* `customerSiteNumber`: Unique customer site/location number from the ERP system, provided to you, or searchable via API
* `memoLineName`: Memo line provided to you. It controls the accounting generated for your invoice.
* `paymentTerm`: Name of the payment terms for your invoice, provided to you
* `lines.unitOfMeasureName`: Unit of measure names can be searched via API

See [Validations](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.4%20AR%20Invoice/HOME?id=arinvoice-api-validations) for the full list of checks, including the values the API changes on your behalf before submission.

#### Access Controls

* `arInvoiceCreate` and the status queries require the `erp:writer-receivable` role.

The mutation runs its customer, memo line and chartstring checks internally, so it needs no other roles.

#### Supporting Operations

##### Header Values

* `consumerTrackingId`
* `consumerReferenceId`
* `consumerNotes`
* `boundaryApplicationName`
* `consumerId`

##### AR Values

* `batchSourceName`
* `transactionTypeName`
* `transactionNumber`
* `customerAccountNumber`
* `customerSiteNumber`
* `transactionDate`
* `accountingDate`
* `memoLineName`
* `paymentTerm`
* `lines`
  * `lineType`
  * `lineNumber`
  * `description`
  * `lineAmount`
  * `quantity`
  * `unitOfMeasureName`
  * `customerOrderedQuantity`
  * `unitSellingPrice`
  * `unitStandardPrice`
  * `memoLineName`
  * `distributions`
    * `distributionAccountClass`
    * `amount`
    * `percent`
    * `glSegments`
    * `glSegmentString`

#### Basic Use

1. Call `arInvoiceCreate` with an `ArInvoiceRequestInput` payload.
2. The GraphQL server checks the structure, required fields, formats and maximum lengths. Problems here come back in the standard GraphQL `errors` array.
3. The API server runs the invoice-specific validations against a local copy of Oracle data.
4. If any validation fails, the response has `requestStatus.requestStatus = REJECTED` and the errors are in `validationResults`. Nothing is saved. Fix the payload and submit again with the same `consumerTrackingId`.
5. If validation passes, the request is saved with status `PENDING` and the response includes a `requestId`.
6. Later, call `arInvoiceRequestStatus` with the `requestId` (or `arInvoiceRequestStatusByConsumerTracking` with your tracking ID) to see whether Oracle accepted the invoice.

Two header flags behave specially on this request:

* `validateOnly: true` runs every validation and returns `VALIDATED` when the payload passes. The request isn't saved or sent to Oracle, and the tracking ID stays available.
* `batchRequest` is not supported. The server sets it to `false` whatever you send.

#### Operations

##### `arInvoiceCreate`

> Submits an AR Invoice for validation and submission to the Oracle ERP system. Returns a handle with the results of the request submission. This handle contains the operation to submit back to this server to get the results.

* **Parameters**
  * `data : ArInvoiceRequestInput!`
* **Returns**
  * `ArInvoiceRequestStatusOutput!`

##### `arInvoiceRequestStatus`

> Gets the status of a previously submitted request by the API-assigned request ID.

* **Parameters**
  * `requestId : UUID!`
* **Returns**
  * `ArInvoiceRequestStatusOutput`

##### `arInvoiceRequestStatusByConsumerTracking`

> Gets the status of a previously submitted request by the `consumerTrackingId` you sent in the header.

* **Parameters**
  * `consumerTrackingId : String!`
* **Returns**
  * `ArInvoiceRequestStatusOutput`

##### `arInvoiceRequestStatusByConsumerReference`

> Gets the status of all requests submitted with the given `consumerReferenceId`.

* **Parameters**
  * `consumerReferenceId : String!`
* **Returns**
  * `[ArInvoiceRequestStatusOutput!]!`


<!--BREAK-->
## ArInvoice API Validations

Validation runs in two stages. The GraphQL server checks the payload's shape first; if that fails you get a standard GraphQL `errors` array and no request status. If the shape is fine, the API runs the data checks below against a local copy of Oracle data.

Every error found is returned in `validationResults.errorMessages`, with the matching property path at the same index in `validationResults.messageProperties`. Any error rejects the whole request. One exception: the [line checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.4%20AR%20Invoice/HOME?id=line-checks) stop at the first failure, so fix it and validate again (for example with `validateOnly: true`) to find the next one.

### Per GraphQL Data Model and Type Resolvers

> Enforced by the GraphQL parser and the data types in the schema.

* Valid JSON data structure.
* Required fields are present: `batchSourceName`, `transactionTypeName`, `transactionNumber`, `customerAccountNumber`, `customerSiteNumber`, `transactionDate`, `paymentTerm` and `lines`, and `lineType`, `lineNumber`, `description` and `lineAmount` on every line.
* `NonEmptyTrimmedString*` fields are non-blank after trimming and within their maximum length (for example `transactionNumber` ≤ 20 characters and `memoLineName` ≤ 50 characters).
* `transactionDate` and `accountingDate` are `YYYY-MM-DD` dates.
* `lineAmount`, `quantity`, `unitSellingPrice`, `unitStandardPrice`, `customerOrderedQuantity` and the distribution `amount` and `percent` are not negative.
* `lineType` and `distributionAccountClass` are values of their enums.
* `GlSegmentInput` has `entity`, `fund`, `department` and `account`, and every segment matches its format.
* `glSegmentString` matches its delimited format.

### Request Header Checks

* `boundaryApplicationName` must be provided.
* The consumer ID taken from your API credentials must exist and be enabled. (Any `consumerId` in the header is replaced with the authenticated one.)
* `consumerTrackingId` must not match a request you previously submitted successfully. Rejected and `validateOnly` requests aren't saved, so you can reuse their tracking IDs.

### Defaults Applied Before Validation

* `batchRequest`: always set to `false`. AR invoices aren't batched.
* `lines.lineNumber`: replaced with the line's position in `lines`, starting at 1. Whatever you send is overwritten.
* `lines.memoLineName`: a line without one gets the invoice's `memoLineName`.

The API reads [feature flags](/6.X%20Integration%20Platform%20Infrastructure/6.5%20Support%20Tables/6.5.2%20Consumer%20Information/HOME?id=consumer-feature-flags) from the mapping for your consumer ID, your `batchSourceName` and the category `AR Invoice`, but none of them changes the AR invoice checks. The distribution chartstrings always get the default GL rules.

### Data Validation

#### Invoice

* `batchSourceName` must match an `ArBatchSource` name.
* `customerAccountNumber` must match an `ArCustomerAccount`.
* `customerSiteNumber` must match an `ArPartySite` party site number.
* `memoLineName`, if provided:
  * must match an `ArMemoLine`;
  * must have an effective start date;
  * must be in effect today: not before its effective start date, and not after its effective end date if it has one.

#### Line Checks

* At least one line is required.
* No more than 10,000 lines. (The limit is set by the `MAXIMUM_AR_INVOICE_LINES` server setting. The deployment template defaults it to 1,000.)
* Each line needs a `unitOfMeasureName` that matches an `ErpUnitOfMeasure` **name** exactly (for example `Each`). The schema marks it optional, but the API rejects a line without one.
* If a line has both `quantity` and `unitSellingPrice`, then `quantity × unitSellingPrice`, rounded to the cent, must equal `lineAmount`.

Distributions are optional. When a line has them:

* No more than 10,000 distributions on the line (the same `MAXIMUM_AR_INVOICE_LINES` setting).
* All distributions must use `amount` or all must use `percent`. A line can't mix the two.
* If the first distribution has an `amount`, the amounts must add up to the `lineAmount`. If it has a `percent`, the percentages must add up to 100. Both totals are rounded to two decimal places first.
* Each distribution needs `glSegments` or `glSegmentString`, but not both.
* The segments are validated with the same [GL segment checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=gl-segment-checks) as the GL Journal, including the cross-validation rules and boundary application rules. Segment dates are checked against today's date.

These checks run line by line, in the order above, and stop at the first one that fails. The remaining lines and distributions aren't checked until it's fixed.

#### Memo Lines

These run on every line, even after a line check has failed.

* Every line must end up with a `memoLineName`, either its own or the invoice's.
* That memo line must match an `ArMemoLine`. A memo line given on a line isn't checked for effective dates.

### Values the API Changes Before Submission

The stored request (`actionRequestPayload` on the status) shows the final values.

| Field                               | Change                                                      |
| ----------------------------------- | ----------------------------------------------------------- |
| `header.batchRequest`               | Set to `false`.                                             |
| `lines.lineNumber`                  | Renumbered 1, 2, 3, … in the order the lines were sent.     |
| `lines.memoLineName`                | Filled in from the invoice's `memoLineName` when blank.     |
| `lines.distributions.glSegmentString` | Parsed into `glSegments`.                                 |

### Checks Not Performed by the API

Oracle may still reject an invoice that passes the API for these reasons. Any such failure appears in `processingResult` on a later status check.

* `batchSourceName` isn't checked against your consumer mapping. Any existing batch source is accepted.
* `customerSiteNumber` isn't checked against the customer account.
* `transactionTypeName`, `paymentTerm` and `accountingDate` aren't validated.
* `transactionNumber` isn't checked for duplicates.
* The revenue entity that a memo line generates isn't compared with the batch source's entity.

### AR Invoice Error Messages

> Errors specific to AR invoices. GL chartstring errors are the same as the GL Journal's. Line and distribution numbers in messages start at 0, so line `0` is the first line.

<!-- tells: off -->
| Message                                                                                                                           | Property                            |
| --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| The batch source name specified [%s] does not exist in the system.                                                               | `ArInvoiceInput`                    |
| The Customer Account specified [%s] does not exist in the system.                                                                | `ArInvoiceInput`                    |
| The Customer Account Site specified [%s] does not exist in the system.                                                           | `ArInvoiceInput`                    |
| The MemoLine name specified [%s] does not exist in the system.                                                                   | `ArInvoiceInput.memoLineName`       |
| The effective start date for MemoLine name specified [%s] does not exist in the system.                                          | `ArInvoiceInput.memoLineName`       |
| Memo Line [%s] is not valid as the current date is before the effective start date of [%s]                                       | `ArInvoiceInput.memoLineName`       |
| Memo Line [%s] is not valid as the current date is past the effective end date of [%s]                                           | `ArInvoiceInput.memoLineName`       |
| Invoice must have at least one line                                                                                               | `lines`                             |
| Invoice has too many lines, maximum allowed is: "%d"                                                                             | `lines.length`                      |
| The Unit of Measure specified [%s] on line [%s] does not exist in the system.                                                    | `lines`                             |
| If quantity and unitSellingPrice are both provided their sum: (%s) must equal the lineAmount (%s).                               | `lines[quantity\|unitSellingPrice\|` |
| Invoice line #%d has too many distributions, maximum allowed is: "%d"                                                            | `lines.distributions`               |
| Invoice line #%d has distributions with a mix of Amounts and Percentages, which is not allowed                                   | `lines[amount \| percentage]`       |
| Distributions for Invoice line #%d adds up to "%f", which is different than the line total "%f"                                  | `lines.distributions`               |
| Distributions for Invoice line #%d adds up to "%f", but should add up to 100                                                     | `lines.distributions`               |
| Cannot enter both: glSegments and glSegmentString                                                                                 | `lines.glSegments`                  |
| No memoLineName was specified at either header or line for line [%s]                                                              | `lines[n].memoLineName`             |
| The MemoLine name specified [%s] for invoice on line [%s] does not exist in the system.                                          | `lines[n].memoLineName`             |
<!-- tells: on -->

GL chartstring errors on a distribution are prefixed with `lines[n].distributions[n].`, followed by the segment, for example `lines[0].distributions[1].glSegments.fund`.


#### Data Object to Oracle Mapping

> Base Object:                               `ArInvoiceRequestInput`
> `payload`:                                 `ArInvoiceInput`
> `payload.lines`:                           `[ArInvoiceLineInput!]!`
> `payload.lines.distributions`:             `[ArInvoiceDistributionInput!]!`
> `payload.lines.distributions.glSegments`:  `GlSegmentInput`

* [Oracle AutoInvoice Documentation](https://docs.oracle.com/cd/E18727_01/doc.121/e13512/T447348T383863.htm)
* [Table: RA_INTERFACE_LINES_ALL](https://docs.oracle.com/en/cloud/saas/financials/21d/oedmf/rainterfacelinesall-8520.html)
* [Table: RA_INTERFACE_DISTRIBUTIONS_ALL](https://docs.oracle.com/en/cloud/saas/financials/21d/oedmf/rainterfacelinesall-8520.html)

| GraphQL Property                                     | Req? | Oracle FBDI Destination                            | Column                           |
| ---------------------------------------------------- | ---- | -------------------------------------------------- | -------------------------------- |
| **Invoice Header Fields**                            |      | ------------------------------------               | `RA_INTERFACE_LINES_ALL`         |
| Constant: `UCD Business Unit`                        | Yes  | Business Unit Name                                 | BU_NAME                          |
| payload.batchSourceName                              | Yes  | Transaction Batch Source Name                      | BATCH_SOURCE_NAME                |
| payload.transactionTypeName                          | Yes  | Transaction Type Name                              | CUST_TRX_TYPE_NAME               |
| payload.paymentTermsName                             |      | Payment Terms                                      | TERM_NAME                        |
| payload.transactionNumber                            | Yes  | Transaction Number                                 | TRX_NUMBER                       |
| payload.customerAccountNumber                        | Yes  | Original System Bill-to Customer Reference         | ORIG_SYSTEM_BILL_CUSTOMER_REF    |
| payload.customerSiteNumber                           | Yes  | Original System Bill-to Customer Address Reference | ORIG_SYSTEM_BILL_ADDRESS_REF     |
| payload.transactionDate                              | Yes  | Transaction Date                                   | TRX_DATE                         |
| payload.accountingDate                               |      | Accounting Date                                    | GL_DATE                          |
| **Invoice Line Fields**                              |      | ------------------------------------               | `RA_INTERFACE_LINES_ALL`         |
| payload.lines.lineType                               | Yes  | Transaction Line Type                              | LINE_TYPE                        |
| payload.lines.memoLineName                           |      | Memo Line Name                                     | MEMO_LINE_NAME                   |
| payload.lines.description                            | Yes  | Transaction Line Description                       | DESCRIPTION                      |
| payload.lines.amount                                 | Yes  | Transaction Line Amount                            | AMOUNT                           |
| payload.lines.quantity                               |      | Transaction Line Quantity                          | QUANTITY                         |
| payload.lines.unitOfMeasureCode                      |      | Unit of Measure Code                               | UOM_CODE                         |
| payload.lines.customerOrderedQuantity                |      | Customer Ordered Quantity                          | QUANTITY_ORDERED                 |
| payload.lines.unitSellingPrice                       |      | Unit Selling Price                                 | UNIT_SELLING_PRICE               |
| payload.lines.unitStandardPrice                      |      | Unit Standard Price                                | UNIT_STANDARD_PRICE              |
| Constant: `USD`                                      |      | Currency Code                                      | CURRENCY_CODE                    |
| Constant: `User`                                     |      | Currency Conversion Type                           | CONVERSION_TYPE                  |
| Constant: `1`                                        |      | Currency Conversion Rate                           | CONVERSION_RATE                  |
| Constant: `UCD Context`                              |      | Line Transactions Flexfield Context                | INTERFACE_LINE_CONTEXT           |
| payload.transactionNumber                            |      | Line Transactions Flexfield Segment 1              | INTERFACE_LINE_ATTRIBUTE1        |
| Computed: (Line Number)                              |      | Line Transactions Flexfield Segment 2              | INTERFACE_LINE_ATTRIBUTE2        |
| **Invoice Line Distribution Fields**                 |      | ------------------------------------               | `RA_INTERFACE_DISTRIBUTIONS_ALL` |
| Constant: `UCD Context`                              |      | Line Transactions Flexfield Context                | INTERFACE_LINE_CONTEXT           |
| payload.transactionNumber                            |      | Line Transactions Flexfield Segment 1              | INTERFACE_LINE_ATTRIBUTE1        |
| Computed: (Line Number)                              |      | Line Transactions Flexfield Segment 2              | INTERFACE_LINE_ATTRIBUTE2        |
| Constant: `UCD Business Unit`                        | Yes  | Business Unit Name                                 | BU_NAME                          |
| payload.lines.distributions.distributionAccountClass | Yes  | Account Class                                      | ACCOUNT_CLASS                    |
| payload.lines.distributions.amount                   | ***  | Amount                                             | AMOUNT                           |
| payload.lines.distributions.percent                  | ***  | Percent                                            | PERCENT                          |
| payload.lines.distributions.glSegments.entity        | Yes  | Accounting Flexfield Segment 1                     | SEGMENT1                         |
| payload.lines.distributions.glSegments.fund          | Yes  | Accounting Flexfield Segment 2                     | SEGMENT2                         |
| payload.lines.distributions.glSegments.department    | Yes  | Accounting Flexfield Segment 3                     | SEGMENT3                         |
| payload.lines.distributions.glSegments.account       | Yes  | Accounting Flexfield Segment 4                     | SEGMENT4                         |
| payload.lines.distributions.glSegments.purpose       |      | Accounting Flexfield Segment 5                     | SEGMENT5                         |
| payload.lines.distributions.glSegments.program       |      | Accounting Flexfield Segment 6                     | SEGMENT6                         |
| payload.lines.distributions.glSegments.project       |      | Accounting Flexfield Segment 7                     | SEGMENT7                         |
| payload.lines.distributions.glSegments.activity      |      | Accounting Flexfield Segment 8                     | SEGMENT8                         |
| Constant: `0000`                                     |      | Accounting Flexfield Segment 9                     | SEGMENT9                         |
| Constant: `000000`                                   |      | Accounting Flexfield Segment 10                    | SEGMENT10                        |
| Constant: `000000`                                   |      | Accounting Flexfield Segment 11                    | SEGMENT11                        |

* Either Amount or Percent are required, but not both.

###### Questions

##### Property Lookup Validations

| GraphQL Property                                  | Local Data Object      | Local Data Object Property |
| ------------------------------------------------- | ---------------------- | -------------------------- |
| payload.batchSourceName                           | ArBatchSource          | name                       |
| payload.transactionTypeName                       | ArTransactionSource    | name                       |
| payload.customerAccountNumber                     | ArCustomer             |                            |
| payload.paymentTermsName                          | ArPaymentTerm          | name                       |
| payload.customerSiteNumber                        | ArCustomerSite         |                            |
| payload.memoLineName                              | ArMemoLine             | name                       |
| payload.lines.unitOfMeasureCode                   | ErpUnitOfMeasure       | code                       |
| payload.lines.distributions.glSegments.entity     | ErpEntity              | code                       |
| payload.lines.distributions.glSegments.fund       | ErpFund                | code                       |
| payload.lines.distributions.glSegments.department | ErpFinancialDepartment | code                       |
| payload.lines.distributions.glSegments.account    | ErpAccount             | code                       |
| payload.lines.distributions.glSegments.purpose    | ErpPurpose             | code                       |
| payload.lines.distributions.glSegments.program    | ErpProgram             | code                       |
| payload.lines.distributions.glSegments.project    | ErpProject             | code                       |
| payload.lines.distributions.glSegments.activity   | ErpActivity            | code                       |
