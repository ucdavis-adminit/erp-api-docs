# 3.2.3.5 PPM Award

<!--BREAK-->
### Action Request: `PpmAward`

#### Overview

This request lets a boundary application create a sponsored award in Oracle PPM (Grants Management). Each call carries one award, along with its CFDA numbers, references and terms, and can optionally link the award to an existing sponsored project.

The API validates the payload against a local copy of Oracle data before accepting it. Accepted requests are stored and later picked up by the integration platform, which creates the award in Oracle. The response tells you whether the request was accepted and, if not, lists every validation error found.

See [Validations](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.5%20PPM%20Award/HOME?id=ppmaward-api-validations) for the full list of checks, including the values the API changes on your behalf before submission.

#### Access Controls

* `ppmAwardCreate` and the status queries require the `erp:writer-award` role.

The lookup operations below need `erp:reader-refdata`.

#### Basic Use

1. Call `ppmAwardCreate` with a `PpmAwardRequestInput` payload. Include your own `consumerId` in the header (see below).
2. The GraphQL server checks the structure, required fields, formats and maximum lengths. Problems here come back in the standard GraphQL `errors` array.
3. The API server runs the award-specific validations against a local copy of Oracle data.
4. If any validation fails, the response has `requestStatus.requestStatus = REJECTED` and the errors are in `validationResults`. Nothing is saved. Fix the payload and submit again with the same `consumerTrackingId`.
5. If validation passes, the request is saved with status `PENDING` and the response includes a `requestId`. Any warnings are in `validationWarnings`.
6. Later, call `ppmAwardCreateStatus` with the `requestId` (or `ppmAwardCreateStatusByConsumerTracking` with your tracking ID) to see whether Oracle created the award.

Header behavior specific to this request:

* `consumerId` is taken from the header as sent. Unlike most action requests, it isn't replaced with the consumer ID from your API credentials, and the header checks run against it. Always send your own consumer ID.
* `validateOnly: true` runs every validation and returns `VALIDATED` when the payload passes. The request isn't saved or sent to Oracle, and the tracking ID stays available.
* `batchRequest` is not supported. The server sets it to `false` whatever you send.

#### Operations

##### `ppmAwardCreate`

> Validates an award and, if it passes, saves it for creation in Oracle. Returns the request status, any validation errors and any warnings.

* **Parameters**
  * `data : PpmAwardRequestInput!`
* **Returns**
  * `PpmAwardRequestStatusOutput!`

##### `ppmAwardCreateStatus`

> Gets the status of a previously submitted request by the API-assigned request ID.

* **Parameters**
  * `requestId : UUID!`
* **Returns**
  * `PpmAwardRequestStatusOutput`

##### `ppmAwardCreateStatusByConsumerTracking`

> Gets the status of a previously submitted request by the `consumerTrackingId` you sent in the header.

* **Parameters**
  * `consumerTrackingId : String!`
* **Returns**
  * `PpmAwardRequestStatusOutput`

##### `ppmAwardCreateStatusByConsumerReference`

> Gets the status of all requests submitted with the given `consumerReferenceId`.

* **Parameters**
  * `consumerReferenceId : String!`
* **Returns**
  * `[PpmAwardRequestStatusOutput]!`

#### Supporting Lookup Operations

| What you need                         | Operation(s)                                          |
| ------------------------------------- | ----------------------------------------------------- |
| Award purpose codes                   | `ppmAwardPurpose`, `ppmAwardPurposeAll`               |
| Award type codes                      | `ppmAwardType`, `ppmAwardTypeAll`                     |
| Whether an award number is taken      | `ppmAwardByPpmAwardNumber`                            |
| The project to link to                | `ppmProjectByNumber`                                  |

#### Request Object Data Types

* Main Object: `PpmAwardRequestInput`
  * `header` : [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)!
  * `payload` : `PpmAwardCreateInput`!

##### `PpmAwardCreateInput`

| Property Name                   | GraphQL Type                  | Notes                                                                                     |
| ------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------- |
| ppmAwardNumber                  | PpmAwardNumber!               | Award number used internally to PPM, generally of the form `A1234567`. Must not exist yet. |
| sponsorAwardNumber              | NonEmptyTrimmedString60!      | Award number tracked by the sponsor.                                                      |
| awardName                       | NonEmptyTrimmedString240!     |                                                                                           |
| awardDescription                | NonEmptyTrimmedString240!     |                                                                                           |
| awardStartDate                  | LocalDate!                    |                                                                                           |
| awardEndDate                    | LocalDate!                    | On or after `awardStartDate`.                                                             |
| awardPurpose                    | NonEmptyTrimmedString30!      | `ORA_GMS_AWARD_PURPOSE_CODE` lookup code.                                                 |
| awardType                       | NonEmptyTrimmedString30!      | `ORA_GMS_AWARD_TYPE` lookup code, for example Federal or Private grants.                  |
| awardContractType               | PpmAwardContractType!         | `UCD_Grants_and_Contracts` or `UCD_Clinical_Trials`.                                      |
| fundingSource                   | PpmFundingSourceNumber!       | Must equal `sponsorNumber`.                                                               |
| directFundingAmount             | NonNegativeFloat!             |                                                                                           |
| indirectFundingAmount           | NonNegativeFloat!             |                                                                                           |
| sponsorNumber                   | NonEmptyTrimmedString30!      | Must equal `fundingSource`.                                                               |
| hasFederalFlowThru              | Boolean!                      | Whether federal money passes through a non-federal sponsor.                               |
| federalFlowThruSponsorNumber    | NonEmptyTrimmedString30       | Originating federal sponsor, when `hasFederalFlowThru` is true.                           |
| principalInvestigatorEmployeeId | UcEmployeeId!                 | UCPath employee ID of the PI.                                                             |
| projectNumber                   | PpmProjectNumber              | Optional sponsored project to link the award to.                                          |
| awardCfda                       | [PpmCfdaInput!]!              | CFDA (Assistance Listing) numbers, each as `{ cfda }`.                                    |
| awardReferences                 | [PpmAwardReferenceInput!]!    | Each as `{ referenceType, referenceValue }`.                                              |
| awardTerms                      | [PpmAwardTermInput!]!         | Each as `{ termCategory, termName }`.                                                     |

#### Response Objects

* `PpmAwardRequestStatusOutput`
  * `requestStatus` : [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)!
  * `processingResult` : [`ProcessingResult`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=data-object-processingresult)
  * `validationResults` : [`ValidationResponse`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=validationresponse)
  * `validationWarnings` : `[SegmentWarning!]`


<!--BREAK-->
## PpmAward API Validations

Validation runs in two stages. The GraphQL server checks the payload's shape first; if that fails you get a standard GraphQL `errors` array and no request status. If the shape is fine, the API runs the data checks below against a local copy of Oracle data.

The data checks don't stop at the first problem. Every error found is returned in `validationResults.errorMessages`, with the matching property path at the same index in `validationResults.messageProperties`. Any error rejects the whole request. Warnings are returned in `validationWarnings` and never reject a request.

### Per GraphQL Data Model and Type Resolvers

> Enforced by the GraphQL parser and the data types in the schema.

* Valid JSON data structure.
* Required fields are present. Only `federalFlowThruSponsorNumber` and `projectNumber` are optional. `awardCfda`, `awardReferences` and `awardTerms` are required but may be empty lists.
* `NonEmptyTrimmedString*` fields are non-blank after trimming and within their maximum length (for example `awardName` ≤ 240 characters).
* `awardStartDate` and `awardEndDate` are `YYYY-MM-DD` dates.
* `directFundingAmount` and `indirectFundingAmount` are not negative.
* `awardContractType` is `UCD_Grants_and_Contracts` or `UCD_Clinical_Trials`.
* `ppmAwardNumber`, `fundingSource`, `principalInvestigatorEmployeeId` and `projectNumber` match their formats.

### Request Header Checks

* `boundaryApplicationName` must be provided.
* The header's `consumerId` must exist and be enabled. On this request the header value is used as sent; it isn't replaced with the consumer ID from your API credentials.
* `consumerTrackingId` must not match a request previously submitted successfully under that `consumerId`. Rejected and `validateOnly` requests aren't saved, so you can reuse their tracking IDs.

The API looks up [feature flags](/6.X%20Integration%20Platform%20Infrastructure/6.5%20Support%20Tables/6.5.2%20Consumer%20Information/HOME?id=consumer-feature-flags) on the mapping with your consumer ID as both the consumer and the source, and the category `PPM Award`. None of them changes the award checks, and the mapping isn't required to exist.

### Data Validation

#### Award

* `ppmAwardNumber` must not already be used by an award in Oracle.
* `awardEndDate` must not be before `awardStartDate`. They may be the same day.
* `awardPurpose` must be an enabled lookup code of type `ORA_GMS_AWARD_PURPOSE_CODE`.
* `awardType` must be an enabled lookup code of type `ORA_GMS_AWARD_TYPE`.

#### Principal Investigator

* `principalInvestigatorEmployeeId` must match an `ErpUser` by employee ID, and that user must have an email address. The user's `active` flag isn't checked.

#### Sponsor and Funding Source

* `fundingSource` must equal `sponsorNumber`.
* If they match, `fundingSource` must exist as a PPM funding source.

#### CFDA Numbers, Terms and References

* Each `awardCfda.cfda` must be an existing CFDA number.
* Each `awardTerms` entry's `termCategory` and `termName` must exist together as a pair.
* No two `awardReferences` entries may have the same `referenceType` and `referenceValue`.
* Each `awardReferences.referenceType` must be an existing reference type. The `referenceValue` isn't checked.

#### Linked Project

Only checked when `projectNumber` is provided.

* If the project isn't in the local copy of Oracle data yet (for example because it was created recently), the request isn't rejected. A warning on `projectNumber` says the project's sponsored status and dates weren't checked.
* Otherwise:
  * the project must be a sponsored project;
  * `awardStartDate` must be on or after the project's start date;
  * `awardEndDate` must be on or before the project's end date.

These three checks stop at the first failure.

### Values the API Changes Before Submission

The stored request (`actionRequestPayload` on the status) shows the final values, which use the property names expected by the Oracle REST API.

| Field                         | Change                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| `header.batchRequest`         | Set to `false`.                                                                            |
| `awardContractType`           | Underscores become spaces (`UCD_Clinical_Trials` becomes `UCD Clinical Trials`).           |
| `awardPurpose`                | The lookup code is replaced with the purpose's name.                                       |
| `principalInvestigatorEmail`  | Added: the principal investigator's email address.                                         |
| `awardCfda`                   | `cfda` is renamed `Cfda`.                                                                  |
| `awardReferences`             | `referenceType` and `referenceValue` are renamed `ReferenceTypeName` and `ReferenceValue`. |
| `awardTerms`                  | `termCategory` and `termName` are renamed `TermsCategoryName` and `TermsName`, and `Description` is set to the term name. |

### Checks Not Performed by the API

Oracle may still reject an award that passes the API for these reasons. Any such failure appears in `processingResult` on a later status check.

* `sponsorNumber` isn't checked against Oracle's sponsors beyond matching `fundingSource`.
* `federalFlowThruSponsorNumber` isn't validated, and isn't required when `hasFederalFlowThru` is true.
* `sponsorAwardNumber` isn't checked for duplicates.
* The principal investigator's active status isn't checked.
* Award reference values aren't checked.
* A linked project that isn't in the local data isn't checked at all.

### Award Error Messages

<!-- tells: off -->
| Message                                                                                                 | Property                                      |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| %s does not exist or is not an active employee.                                                         | `payload.principalInvestigatorEmployeeId`     |
| Award Number (%s) already exists.                                                                       | `payload.ppmAwardNumber`                      |
| End Date (%s) must be after Start Date (%s).                                                            | `payload.awardEndDate`                        |
| Award Purpose Code (%s) does not exist.                                                                 | `payload.awardPurpose`                        |
| Award Type (%s) does not exist.                                                                         | `payload.awardType`                           |
| CFDA Number (%s) does not exist.                                                                        | `payload.awardCfda`                           |
| The fund source number (%s) and sponsor number (%s) do not match                                        | `payload.fundingSource, payload.sponsorNumber` |
| The fund source number (%s) does not exist.                                                             | `payload.fundingSource`                       |
| Term Category (%s) Term Name (%s) combination does not exist.                                           | `payload.awardTerms`                          |
| Reference Type (%s) Reference Value (%s) combination is repeated in this request.                       | `payload.awardReferences`                     |
| Reference Type (%s) does not exist.                                                                     | `payload.awardReferences`                     |
| Project Number (%s) has project type %s. Only sponsored projects can be linked to an award.             | `payload.projectNumber`                       |
| The Award Start Date (%s) must be on or after the Project Start Date (%s).                              | `payload.awardStartDate`                      |
| The Award End Date (%s) must be on or before the Project End Date (%s).                                 | `payload.awardEndDate`                        |
<!-- tells: on -->

| Warning                                                                                                   | `segmentName`   |
| --------------------------------------------------------------------------------------------------------- | --------------- |
| Project Number (%s) is not yet in the ERP data, so its sponsored status and dates were not checked.       | `projectNumber` |
