# 3.2.3.2 SCM Payment

<!--BREAK-->
### Action Request: `ScmInvoicePayment`

#### Overview

This request allows the submitting boundary application to create a supplier invoice (a PO invoice or a non-PO payment request) in the Oracle Financials system. It accepts the provided data for a single invoice and runs validation prior to storing it for processing by the integration platform.

See [Validations](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.2%20SCM%20Payment/HOME?id=scminvoicepayment-api-validations) for the full list of checks, including the values the API changes on your behalf before submission.

#### Access Controls

* `scmInvoicePaymentCreate` and the status queries require the `erp:writer-payment` role.
* `scmInvoicePaymentSearch` requires the `erp:reader-refdata` role.

The mutation runs its supplier, purchase order and chartstring checks internally, so it needs no other roles.

#### Basic Use

1. Call `scmInvoicePaymentCreate` with a `ScmInvoicePaymentRequestInput` payload.
2. The GraphQL server checks the structure, required fields, formats and maximum lengths. Problems here come back in the standard GraphQL `errors` array.
3. The API server runs the invoice-specific validations against a local copy of Oracle data.
4. If any validation fails, the response has `requestStatus.requestStatus = REJECTED` and the errors are in `validationResults`. Nothing is saved. Fix the payload and submit again with the same `consumerTrackingId`.
5. If validation passes, the request is saved with status `PENDING` and the response includes a `requestId`.
6. Later, call `scmInvoicePaymentRequestStatus` with the `requestId` (or `scmInvoicePaymentRequestStatusByConsumerTracking` with your tracking ID) to see whether Oracle accepted the invoice.

Two header flags behave specially on this request:

* `validateOnly: true` runs every validation and returns `VALIDATED` when the payload passes. The request isn't saved or sent to Oracle, and the tracking ID stays available.
* `batchRequest` is not supported. The server sets it to `false` whatever you send.

#### Operations

##### `scmInvoicePaymentCreate`

> Validates a supplier invoice and, if it passes, saves it for submission to Oracle. Returns the request status and any validation errors.

* **Parameters**
  * `data : ScmInvoicePaymentRequestInput!`
* **Returns**
  * `ScmInvoicePaymentRequestStatusOutput!`

##### `scmInvoicePaymentRequestStatus`

> Gets the status of a previously submitted request by the API-assigned request ID.

* **Parameters**
  * `requestId : UUID!`
* **Returns**
  * `ScmInvoicePaymentRequestStatusOutput`

##### `scmInvoicePaymentRequestStatusByConsumerTracking`

> Gets the status of a previously submitted request by the `consumerTrackingId` you sent in the header.

* **Parameters**
  * `consumerTrackingId : String!`
* **Returns**
  * `ScmInvoicePaymentRequestStatusOutput`

##### `scmInvoicePaymentRequestStatusByConsumerReference`

> Gets the status of a previously submitted request by the `consumerReferenceId` you sent in the header.

* **Parameters**
  * `consumerReferenceId : String!`
* **Returns**
  * `ScmInvoicePaymentRequestStatusOutput`

##### `scmInvoicePaymentSearch`

> Searches invoices in the Oracle data extract that came from your invoice sources. Provide an `invoiceNumber`, or a `supplierNumber` with an `invoiceDate` range of 30 days or less.

* **Parameters**
  * `filter : ScmInvoicePaymentFilterInput!`
* **Returns**
  * `ScmInvoicePaymentSearchResults!`


<!--BREAK-->
## ScmInvoicePayment API Validations

Validation runs in two stages. The GraphQL server checks the payload's shape first; if that fails you get a standard GraphQL `errors` array and no request status. If the shape is fine, the API runs the data checks below against a local copy of Oracle data.

The data checks don't stop at the first problem. Every error found is returned in `validationResults.errorMessages`, with the matching property path at the same index in `validationResults.messageProperties`. Any error rejects the whole request.

### Per GraphQL Data Model and Type Resolvers

> Enforced by the GraphQL parser and the data types in the schema.

* Valid JSON data structure.
* Required fields are present: `businessUnit`, `invoiceDescription`, `invoiceAmount`, `invoiceNumber`, `invoiceSourceCode`, `invoiceType`, `supplierNumber`, `supplierSiteCode` and `invoiceLines`, and `itemName`, `itemDescription`, `lineAmount` and `lineType` on every line.
* `NonEmptyTrimmedString*` fields are non-blank after trimming and within their maximum length (for example `invoiceNumber` ≤ 50 characters and `supplierSiteCode` ≤ 15 characters).
* `accountingDate` and `invoiceDate` are `YYYY-MM-DD` dates.
* `invoiceType` is `STANDARD`, `CREDIT`, `DEBIT` or `PREPAYMENT`.
* `lineType` is `ITEM`, `TAX`, `MISCELLANEOUS` or `FREIGHT`.
* `quantity` is greater than zero and `purchaseOrderLineNumber` is a positive integer.
* `GlSegmentInput` has `entity`, `fund`, `department` and `account`, and every segment matches its format.
* `PpmSegmentInput` has `project`, `task`, `organization` and `expenditureType`.
* `glSegmentString` and `ppmSegmentString` match their delimited formats.

### Request Header Checks

* `boundaryApplicationName` must be provided.
* The consumer ID taken from your API credentials must exist and be enabled. (Any `consumerId` in the header is replaced with the authenticated one.)
* `consumerTrackingId` must not match a request you previously submitted successfully. Rejected and `validateOnly` requests aren't saved, so you can reuse their tracking IDs.

### Defaults Applied Before Validation

* `batchRequest`: always set to `false`. Invoice payments aren't batched.
* `invoiceDate`: if omitted, today's date is used for the supplier and supplier site date checks.
* Consumer settings: the API looks up the mapping for your consumer ID, your `invoiceSourceCode` and the category `AP Invoice`. If the integration team has set [feature flags](/6.X%20Integration%20Platform%20Infrastructure/6.5%20Support%20Tables/6.5.2%20Consumer%20Information/HOME?id=consumer-feature-flags) on that mapping, they relax the GL and PPM segment rules below.

### Data Validation

#### Invoice Source

* Your consumer ID must have an enabled consumer mapping for this `invoiceSourceCode` with the category `AP Invoice`.

#### Supplier

* `supplierNumber` must exist in `ScmSupplier`.
* The supplier's end date, if it has one, must not be before the `invoiceDate`.
* `supplierSiteCode` must be a site of that supplier.
* The site must be flagged as a pay site.
* The site's effective end date, if it has one, must not be before the `invoiceDate`.

#### Invoice

* `invoiceNumber` must not already exist in Oracle for the same supplier and supplier site.
* `paymentTerms`, if provided, must match an `ScmPaymentTerm` name exactly.
* `accountingDate`, if provided, must fall in an AP accounting period with status *Open* or *Future*.

#### Purchase Order

Only checked when `purchaseOrderNumber` is provided.

* The PO must exist for the given supplier and supplier site.
* Its document status must be `OPEN`.
* Every invoice line except `TAX` and `FREIGHT` lines needs a `purchaseOrderLineNumber`, and that number must be a line on the PO.
* When the PO line has the line type `Quantity`, the invoice line must include `quantity`, `unitPrice` and `unitOfMeasure`. On `ITEM` lines:
  * `quantity` must not be more than the quantity on the PO line;
  * `unitOfMeasure` must match the PO line's unit of measure.
* The unit price isn't compared with the PO.

#### Lines

* At least one line is required.
* No more than 10,000 lines. (The limit is set by the `MAXIMUM_INVOICE_LINES` server setting. The deployment template defaults it to 1,000.)
* When a line has a `quantity`, its `lineAmount` must equal `quantity × unitPrice`.
* The line totals must add up to `invoiceAmount`, which can't be zero. A line's total is `quantity × unitPrice` when it has a `quantity`, and `lineAmount` otherwise. The comparison is exact, so round your amounts the same way on both sides.
* `unitOfMeasure`, if provided, must match an `ErpUnitOfMeasure` **name** exactly (for example `Each`).
* `deliveryToLocationCode`, if provided, must match an `ErpInstitutionLocation` code that is flagged as a delivery site.

#### Chartstrings

* A line can't have both `glSegments` and `ppmSegments`.
* A line can't have both `glSegments` and `glSegmentString`, or both `ppmSegments` and `ppmSegmentString`. If any line breaks this rule, the chartstring checks stop at that line, so the lines after it aren't checked until it's fixed.
* If the line has a `purchasingCategory` with accounts set up, the API replaces part of the chartstring with the category's values. The line total decides which one: at $4,670 or more the category's asset value is used, if it has one.
  * GL: `account` becomes the category's asset account or default account.
  * PPM: `expenditureType` becomes the category's asset or standard expenditure type, or its default GL account code if neither is set.
* GL segments are then validated with the same [GL segment checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=gl-segment-checks) as the GL Journal, including the cross-validation rules and boundary application rules. Segment dates are checked against today's date.
* PPM segments are validated with the same [PPM segment checks](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME?id=ppm-segment-checks) as the GL Journal, using the `accountingDate` (or today's date).

### Values the API Changes Before Submission

The payload sent to Oracle can differ from what you submitted. The stored request (`actionRequestPayload` on the status) shows the final values.

| Field                                            | Change                                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `header.batchRequest`                            | Set to `false`.                                                                                      |
| `invoiceLines.glSegmentString`                   | Parsed into `glSegments`.                                                                            |
| `invoiceLines.ppmSegmentString`                  | Parsed into `ppmSegments`.                                                                           |
| `invoiceLines.glSegments.account`                | Replaced with the purchasing category's default or asset account.                                    |
| `invoiceLines.ppmSegments.expenditureType`       | Replaced with the purchasing category's expenditure type.                                            |
| `invoiceDescription`, `invoiceLines.itemDescription` | Every character other than letters, digits, spaces and `_ + . $ # % -` is replaced with a space. |

Unlike the GL Journal, the API doesn't write derived PPM values back into the payload. The organization and expenditure type keep the length you sent, and a blank award or funding source stays blank.

### Checks Not Performed by the API

Oracle may still reject an invoice that passes the API for these reasons. Any such failure appears in `processingResult` on a later status check.

* A line without any chartstring isn't rejected.
* A line with `glSegmentString` and `ppmSegmentString`, or with one segment object and the other kind's string, isn't rejected. The GL and PPM checks both run on it.
* GL distributions aren't required to use an expense account.
* `invoiceType` isn't compared with the sign of `invoiceAmount`.
* `paymentMethodCode` and `businessUnit` aren't validated.
* The start dates of the supplier and the supplier site aren't checked.
* The unit price isn't compared with the PO line.

### Invoice Payment Error Messages

> Errors specific to invoice payments. GL and PPM chartstring errors are the same as the GL Journal's.

<!-- tells: off -->
| Message                                                                                                                  | Property                         |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| You are not allowed to submit AP Invoice Payments with invoiceSourceCode: %s.                                            | `invoiceSourceCode`              |
| Supplier Number (%s) is invalid.                                                                                         | `supplierNumber`                 |
| The given supplier (%s) is not eligible because the Invoice date: %s is not within the supplier active end date.         | `supplierNumber`                 |
| Supplier Site Code (%s) is invalid.                                                                                      | `supplierSiteCode`               |
| The given supplier site (%s) is not eligible for use on Invoice documents.                                               | `supplierSiteCode`               |
| The given supplier site (%s) is not eligible because the Invoice date: %s is not within the supplier site active end date. | `supplierSiteCode`             |
| Invoice number (%s) already exist for SupplierNumber (%s) and SupplierSiteCode (%s).                                     | `invoiceNumber`                  |
| Payment Term  (%s) is invalid.                                                                                           | `paymentTerms`                   |
| Accounting Date (%s) does not belong to an open Accounting Period.                                                       | `accountingDate`                 |
| Purchase Order number (%s) does not exist for SupplierNumber (%s).                                                       | `purchaseOrderNumber`            |
| The given PO number can not accept invoices. Current Status: (%s)                                                        | `purchaseOrderNumber`            |
| Purchase order line number is required when Purchase Order invoice.                                                      | `lines.purchaseOrderLineNumber`  |
| Purchase Order Line Number (%s) does not exist on PO                                                                     | `lines.purchaseOrderLineNumber`  |
| LineType 'Quantity'  must include values for (quantity), (unitPrice) and (unitOfMeasure).                                | `lines.purchaseOrderLineNumber`  |
| Quantity on invoice cannot exceed quantity on PO. PO has (%s), while invoice has (%s) on line (%s)                       | `lines.purchaseOrderLineNumber`  |
| Units Of measure on invoice must match units of measure on PO. PO has (%s), while invoice has (%s) on line (%s)          | `lines.purchaseOrderLineNumber`  |
| Invoice lines cannot be empty.                                                                                           | `invoiceLines`                   |
| Invoice lines cannot exceeds %d.                                                                                         | `invoiceLines.length`            |
| Invalid price (%s), quantity (%s)and amount (%s) on invoice line.                                                        | `invoiceLines[n].invoiceLines.lineAmount` |
| Invoice lines sum is not equal to  invoice amount.                                                                       | `invoiceAmount`                  |
| Unit of measure (%s) is not valid.                                                                                       | `lines.unitOfMeasure`            |
| Delivery location code (%s) is not valid.                                                                                | `lines.deliveryToLocationCode`   |
| Exactly one segment type is required.  A line may not contain both PPM and GL segment attributes.                        | `[glSegments \| ppmSegments]`    |
| Cannot enter both: glSegments and glSegmentString                                                                        | `lines.glSegments`               |
| Cannot enter both: ppmSegments and ppmSegmentString                                                                      | `lines.ppmSegments`              |
<!-- tells: on -->

The `[n]` in `invoiceLines[n].invoiceLines.lineAmount` counts only the lines that have a `quantity`, starting at 0. GL and PPM chartstring errors use the paths `invoiceLines[n].glSegments.<segment>` and `invoiceLines[n].ppmSegments.<segment>`, where `[n]` is the line's position in `invoiceLines`, starting at 0.


#### Data Object to Oracle Mapping

* [Oracle Create an Invoice Documentation](https://docs.oracle.com/en/cloud/saas/financials/22a/farfa/op-invoices-x-operations-0.html)
* [Table: AP_INVOICE_INTERFACE](https://docs.oracle.com/en/cloud/saas/financials/21d/oedmf/apinvoicesinterface-9830.html#apinvoicesinterface-9830)
* [Table: AP_INVOICE_LINES_INTERFACE](https://docs.oracle.com/en/cloud/saas/financials/21d/oedmf/apinvoicelinesinterface-24960.html#apinvoicelinesinterface-24960)


#### Request Objects

> Objects passed when making calls to the operations above.

* Main Object: `ScmInvoicePaymentRequestInput`

| Property Name | GraphQL Type                                      | Notes                                                              |
| ------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| header        | [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)! | Header information required on all action requests                 |
| payload       | `ScmInvoicePaymentInput`!                         | The main payload used to create the payment in Oracle.  See below. |

<!-- | preValidate   | Boolean                                           | Whether to run more time consuming validations before sending to Oracle. | -->

* Child Request Objects:
  * [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)
  * `DistributionInput`
    * [`GlSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=glsegmentinput)
    * [`GlSegmentString`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME)
    * `glDistributionSetCode` : String
    * [`PpmSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=ppmsegmentinput)


#### Response Objects

* `ScmInvoicePaymentStatusOutput`
  * Child Request Objects:
    * [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)

#### Object Properties

> Note: Object properties are for general documentation only.  The definitive data model is defined by the SDL retrieved from the graphql servers.

##### `ScmInvoicePaymentInput`

| Property Name       | Type                     | Notes                                                                                                                               |
| ------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| accountingDate      | Date                     | The date when the payment is to be accounted.                                                                                       |
| businessUnit        | NonEmptyTrimmedString240 | Indicates the business unit name for the invoice                                                                                    |
| invoiceDescription  | NonEmptyTrimmedString240 | The user description for a payment.                                                                                                 |
| invoiceAmount       | Float                    | The payment amount in payment currency.                                                                                             |
| invoiceDate         | Date                     | The date on the supplier invoice.                                                                                                   |
| invoiceNumber       | NonEmptyTrimmedString50  | The unique number for supplier invoice.                                                                                             |
| invoiceSourceCode   | NonEmptyTrimmedString25  | Code that indicates the feeder system from which an invoice is created                                                              |
| invoiceType         | ScmInvoiceType           | The type of the invoice. The valid invoice types are Standard, Prepayment, Credit Memo, Debit Memo.                                 |
| paymentMethodCode   | NonEmptyTrimmedString30  | The user-entered payment method code that helps to uniquely identify a payment method.                                              |
| paymentTerms        | NonEmptyTrimmedString50  | The payment terms used to calculate installments and to calculate due dates, discount dates, and discount amounts for each invoice. |
| purchaseOrderNumber | NonEmptyTrimmedString30  | The purchase order document number that is matched to the invoice.                                                                  |
| supplierNumber      | NonEmptyTrimmedString30  | The unique number to identify the supplier.                                                                                         |
| supplierSiteCode    | NonEmptyTrimmedString15  | The name of the physical location of the supplier from where the goods and services are rendered.                                   |

##### `ScmInvoiceLineInput`

| Property Name           | Type                                    | Notes                                                                            |
| ----------------------- | --------------------------------------- | -------------------------------------------------------------------------------- |
| itemName                | NonEmptyTrimmedString255                | The inventory item name.                                                         |
| itemDescription         | NonEmptyTrimmedString240                | The description of the invoice line.                                             |
| lineAmount              | Float                                   | The line amount in invoice currency.                                             |
| lineType                | ScmLineType                             | The type of invoice line.  The valid values are Item, Freight and Miscellaneous. |
| purchaseOrderLineNumber | Int                                     | The purchase order line number that is matched to the invoice line.              |
| purchasingCategory      | NonEmptyTrimmedString250                | The unique identifier for the item category.                                     |
| quantity                | Int                                     | The quantity of items                                                            |
| unitOfMeasureCode       | NonEmptyTrimmedString25                 | The unit of measure for the quantity invoiced.                                   |
| unitPrice               | Float                                   | The price charged per unit of a good or service                                  |
|                         |                                         | **GL Distribution / PPM Costing Fields**                                         |
| glSegments              | [`GlSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=glsegmentinput)  |                                                                                  |
| glSegmentString         | String                                  | Delimited complete GL segment string.                                            |
| ppmSegments             | [`PpmSegmentInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=ppmsegmentinput) | PPM POET segment values                                                          |

<!--
##### `ScmPaymentStatusOutput`

> Response provided when the consumer submits a request.

| Property Name         | Type                                         | Notes                                                                                                     |
| --------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| requestStatus         | [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)! | General action request status and tracking information.                                                   |
|                       |                                              | **ScmPayment-Specific Properties**                                                                        |
| paymentProcessRequest | String                                       | The name of payment batch or quick payment identifier.  Only populated once the payment has been created. |
|                       |                                              |                                                                                                           |
-->




#### Data Object to Oracle Mapping

> Base Object:                                             `ScmInvoicePaymentRequestInput`
> `payload`:                                               `ScmInvoicePaymentInput`
> `payload.invoiceLines`:                                  `[ScmInvoiceLineInput]`
> `payload.invoiceLines.invoiceDistributions`:             `[ScmInvoiceDistributionInput]`
> `payload.invoiceLines.invoiceDistributions.glSegments`:  `GlSegmentInput`
> `payload.invoiceLines.invoiceDistributions.ppmSegments`: `PpmSegmentInput`

* [Oracle Create an Invoice Documentation](https://docs.oracle.com/en/cloud/saas/financials/22a/farfa/op-invoices-x-operations-0.html)
* [Table: AP_INVOICES_INTERFACE](https://docs.oracle.com/en/cloud/saas/financials/21d/oedmf/apinvoicesinterface-9830.html#apinvoicesinterface-9830)
* [Table: AP_INVOICE_LINES_INTERFACE](https://docs.oracle.com/en/cloud/saas/financials/21d/oedmf/apinvoicelinesinterface-24960.html#apinvoicelinesinterface-24960)

| GraphQL Property                                 | Req? | Oracle FBDI Destination                                                                           | Column                                              |
|--------------------------------------------------|------|---------------------------------------------------------------------------------------------------|-----------------------------------------------------|
| **Invoice Fields**                               |      | ------------------------------------                                                              | `AP_INVOICES_INTERFACE`                             |
| payload.accountingDate                           |      | The date when the payment is to be accounted.                                                     |                                                     |
| payload.businessUnit                             |      | Indicates the business unit name for the invoice.                                                 | OPERATING_UNIT                                      |
| payload.invoiceDescription                       |      | The statement that describes the invoice.                                                         | DESCRIPTION                                         |
| invoiceAmount                                    | Yes  | The invoice amount in transaction currency. The value must be provided while creating an invoice. | INVOICE_AMOUNT                                      |
| Constant: `USD`                                  |      | Currency of invoice. (USD)                                                                        | INVOICE_CURRENCY_CODE                               |
| payload.invoiceDate                              |      | The date on the supplier invoice.                                                                 | INVOICE_DATE                                        |
| payload.invoiceNumber                            |      | The unique number for supplier invoice.                                                           | INVOICE_NUM                                         |
| payload.invoiceSource                            |      | The source that indicates the feeder system from which an invoice is created.                     | SOURCE ***                                          |
| payload.invoiceSourceCode                        |      | Code that indicates the feeder system from which an invoice is created.                           |                                                     |
| payload.invoiceType                              |      | The type of the invoice. The valid invoice types are Standard, Prepayment, Creditand  Debit.      | INVOICE_TYPE_LOOKUP_CODE ****                       |
| payload.paymentMethodCode                        |      | The user-entered payment method code that helps to uniquely identify a payment method.            | PAYMENT_METHOD_LOOKUP_CODE ****                     |
| payload.paymentTerms                             |      | The payment terms                                                                                 | TERMS_NAME                                          |
| payload.purchaseOrderNumber                      |      | The purchase order document number that is matched to the invoice.                                | PO_NUMBER                                           |
| payload.supplierNumber                           |      | The unique number to identify the supplier.                                                       | VENDOR_NUM                                          |
| payload.supplierSiteCode                         |      | Supplier Site Code                                                                                | VENDOR_SITE_CODE                                    |
| **Invoice Line Fields**                          |      | ------------------------------------                                                              | `AP_INVOICE_LINES_INTERFACE`                        |
| payload.invoiceLines.itemName                    |      | The inventory item name                                                                           |                                                     |
| payload.invoiceLines.itemDescription             |      | The description of the item in the invoice line.                                                  | ITEM_DESCRIPTION                                    |
| payload.invoiceLines.lineAmount                  |      | The line amount in invoice currency.                                                              | AMOUNT                                              |
| payload.invoiceLines.lineType                    |      | The type of invoice line.                                                                         | LINE_TYPE_LOOKUP_CODE ***                           |
| payload.invoiceLines.purchaseOrderLineNumber     |      | The purchase order line number that is matched to the invoice line.                               | PO_LINE_NUMBER                                      |
| payload.invoiceLines.purchasingCategory          |      | The unique identifier for the item category                                                       | PURCHASING_CATEGORY_ID ***                          |
| payload.invoiceLines.quantity                    |      | The quantity of items invoiced                                                                    | QUANTITY_INVOICED                                   |
| payload.invoiceLines.unitOfMeasureCode           |      | The unit of measure for the quantity invoiced                                                     | UNIT_OF_MEAS_LOOKUP_CODE                            |
| payload.invoiceLines.unitPrice                   |      | The price charged per unit of a good or service.                                                  | UNIT_PRICE                                          |
| payload.invoiceLines.ppmSegments.project         |      | Project Number                                                                                    | PROJECT_ID                                          |
| payload.invoiceLines.ppmSegments.task            |      | Task Number                                                                                       | TASK_ID                                             |
| payload.invoiceLines.ppmSegments.expenditureType |      | Expenditure Type                                                                                  | EXPENDITURE_TYPE                                    |
| payload.invoiceLines.ppmSegments.organization    |      | Expenditure Organization                                                                          | EXPENDITURE_ORGANIZATION_ID                         |
| payload.invoiceLines.ppmSegments.award           |      | Contract Name / Contract Number                                                                   | PJC_CONTRACT_NAME / PJC_CONTRACT_NUMBER             |
| payload.invoiceLines.ppmSegments.fundingSource   |      | Funding Source Name / Funding Source Number                                                       | PJC_FUNDING_SOURCE_NAME / PJC_FUNDING_SOURCE_NUMBER |
|                                                  |      |                                                                                                   |                                                     |



#### Questions

> * Where can I map glSegments/ppmSegments on Rest API?
> * Is GLSegmentString '0000-00000-0000000-000000-00-000-0000000000-000000-0000-000000-000000'  mapped to distributionCombination in REST API?
> * Where do we map ppmSegments in REST API?
>
> * Where do I find Manage Payable Lookup tables?!
>
> * GROUP_ID where to obtain this info? VARCHAR2(80) vs input invoiceGroup VARCHAR(255)
> * DOC_CATEGORY_CODE VARCHAR(30) vs documentCategory VARCHAR2(255). Do we need it?
> * SOURCE VARCHAR2(80)  vs invoiceSource VARCHAR2(255).
> * INVOICE_TYPE_LOOKUP_CODE VARCHAR2(25) vs invoiceType
> * PAYMENT_METHOD_LOOKUP_CODE VARCHAR(25) vs paymentMethod VARCHAR2(30)
> * INVENTORY_ITEM_ID item VARCHAR(255)
> * LINE_TYPE_LOOKUP_CODE  vs lineType:ScmLineType
> * PURCHASING_CATEGORY_ID  vs purchasingCategory VARCHAR(250)

#### Validations

> * UNIT_OF_MEAS_LOOKUP_CODE: Validated against INV_UNITS_OF_MEASURE.UNIT_OF_MEASURE? Or perhaps ErpUnitOfMeasure
> * Accounting Date: Date format: YYYY/MM/DD.
>
##### Property Lookup Validations

| GraphQL Property                                        | Local Data Object/Table | Local Data Object Property |
|---------------------------------------------------------|-------------------------|----------------------------|
| payload.invoiceSource                                   |                         |                            |
| payload.customerAccountNumber                           |                         |                            |
| payload.paymentTerms                                    | ArPaymentTerm           | code                       |
| payload.supplier                                        | scmSupplier             | code                       |
| payload.supplierNumber                                  | scmSupplier             | code                       |
| payload.supplierSite                                    | scmSupplier             | code                       |
| payload.invoiceLines.unitOfMeasureCode                  | ErpUnitOfMeasure        | code                       |
| payload.invoiceLines.glSegments.entity                  | ErpEntity               | code                       |
| payload.invoiceLines.glSegments.fund                    | ErpFund                 | code                       |
| payload.invoiceLines.glSegments.department              | ErpFinancialDepartment  | code                       |
| payload.invoiceLines.glSegments.account                 | ErpAccount              | code                       |
| payload.invoiceLines.glSegments.purpose                 | ErpPurpose              | code                       |
| payload.invoiceLines.glSegments.program                 | ErpProgram              | code                       |
| payload.invoiceLines.glSegments.project                 | ErpProject              | code                       |
| payload.invoiceLines.glSegments.activity                | ErpActivity             | code                       |
| payload.lines.distributions.ppmSegments.project         | ppmProject              | code                       |
| payload.lines.distributions.ppmSegments.task            | ppmTask                 | code                       |
| payload.lines.distributions.ppmSegments.organization    | ppmOrganization         | code                       |
| payload.lines.distributions.ppmSegments.expenditureType | ppmExpenditureType      | code                       |
| payload.lines.distributions.ppmSegments.award           | ppmAward                | code                       |
| payload.lines.distributions.ppmSegments.fundingSource   | ppmFundingSource        | code                       |
