# 3.2.3.6 PPM Project

<!--BREAK-->
### Action Request: `PpmProject`

#### Overview

This request lets a boundary application create a project in Oracle PPM. Each call carries one project. The project is created from a template, which the API picks from the legal entity, project type and business unit you send.

The API validates the payload against a local copy of Oracle data before accepting it. Accepted requests are stored and later picked up by the integration platform, which creates the project in Oracle. The response tells you whether the request was accepted and, if not, lists every validation error found.

See [Validations](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.6%20PPM%20Project/HOME?id=ppmproject-api-validations) for the full list of checks, including the values the API changes on your behalf before submission.

#### Access Controls

* `ppmProjectCreate` and the status queries require the `erp:writer-project` role.

The lookup operations below need `erp:reader-refdata`.

#### Basic Use

1. Call `ppmProjectCreate` with a `PpmProjectRequestInput` payload. Include your own `consumerId` in the header (see below).
2. The GraphQL server checks the structure, required fields, formats and maximum lengths. Problems here come back in the standard GraphQL `errors` array.
3. The API server runs the project-specific validations against a local copy of Oracle data.
4. If any validation fails, the response has `requestStatus.requestStatus = REJECTED` and the errors are in `validationResults`. Nothing is saved. Fix the payload and submit again with the same `consumerTrackingId`.
5. If validation passes, the request is saved with status `PENDING` and the response includes a `requestId`.
6. Later, call `ppmProjectCreateStatus` with the `requestId` (or `ppmProjectCreateStatusByConsumerTracking` with your tracking ID) to see whether Oracle created the project.

Header behavior specific to this request:

* `consumerId` is taken from the header as sent. Unlike most action requests, it isn't replaced with the consumer ID from your API credentials, and the header checks run against it. Always send your own consumer ID.
* `validateOnly: true` runs every validation and returns `VALIDATED` when the payload passes. The request isn't saved or sent to Oracle, and the tracking ID stays available.
* `batchRequest` is not supported. The server sets it to `false` whatever you send.

#### Operations

##### `ppmProjectCreate`

> Validates a project and, if it passes, saves it for creation in Oracle. Returns the request status and any validation errors.

* **Parameters**
  * `data : PpmProjectRequestInput!`
* **Returns**
  * `PpmProjectRequestStatusOutput!`

##### `ppmProjectCreateStatus`

> Gets the status of a previously submitted request by the API-assigned request ID.

* **Parameters**
  * `requestId : UUID!`
* **Returns**
  * `PpmProjectRequestStatusOutput`

##### `ppmProjectCreateStatusByConsumerTracking`

> Gets the status of a previously submitted request by the `consumerTrackingId` you sent in the header.

* **Parameters**
  * `consumerTrackingId : String!`
* **Returns**
  * `PpmProjectRequestStatusOutput`

##### `ppmProjectCreateStatusByConsumerReference`

> Gets the status of all requests submitted with the given `consumerReferenceId`.

* **Parameters**
  * `consumerReferenceId : String!`
* **Returns**
  * `[PpmProjectRequestStatusOutput]!`

#### Supporting Lookup Operations

| What you need                                   | Operation(s)                          |
| ----------------------------------------------- | ------------------------------------- |
| The template your project will be created from  | `ppmTemplateByTemplateAttributes`     |
| Legal entity codes                              | `erpLegalEntityByCode`                |
| Owning organization codes                       | `ppmOrganization`, `ppmOrganizationSearch` |
| Whether a project number is taken               | `ppmProjectByNumber`                  |

#### Request Object Data Types

* Main Object: `PpmProjectRequestInput`
  * `header` : [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)!
  * `payload` : `PpmProjectCreateInput`!

##### `PpmProjectCreateInput`

| Property Name         | GraphQL Type                | Notes                                                                                           |
| --------------------- | --------------------------- | ----------------------------------------------------------------------------------------------- |
| projectNumber         | PpmProjectNumber!           | Number for the new project. Must not be in use.                                                 |
| projectType           | PpmProjectType!             | `Internal`, `Capital`, `Fabrication`, `Sponsored`, `Sponsored_Capital` or `Sponsored_Fabrication`. |
| businessUnit          | ErpBusinessUnit!            | `UCD_Business_Unit`, `UCD_CGA_Business_Unit` or `UCD_REQ_Business_Unit`.                        |
| owningOrganization    | PpmExpenseOrganizationCode! | Code of the PPM organization that owns the project.                                             |
| templateProjectNumber | NonEmptyTrimmedString30     | Optional. If sent, must match the template the API picks.                                       |
| legalEntityCode       | ErpEntityCode!              | Together with `projectType` and `businessUnit`, picks the template.                            |
| projectName           | NonEmptyTrimmedString240!   | Must be unique across all projects.                                                             |
| projectDescription    | NonEmptyTrimmedString2000   |                                                                                                 |
| projectStartDate      | LocalDate!                  | No more than nine months from today.                                                            |
| projectFinishDate     | LocalDate!                  | On or after `projectStartDate`.                                                                 |
| projectManager        | UcEmployeeId!               | UCPath employee ID of the project manager.                                                      |
| principalInvestigator | UcEmployeeId                | UCPath employee ID of the PI. Required when the template is a sponsored project.                |

#### Response Objects

* `PpmProjectRequestStatusOutput`
  * `requestStatus` : [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)!
  * `processingResult` : [`ProcessingResult`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=data-object-processingresult)
  * `validationResults` : [`ValidationResponse`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=validationresponse)


<!--BREAK-->
## PpmProject API Validations

Validation runs in two stages. The GraphQL server checks the payload's shape first; if that fails you get a standard GraphQL `errors` array and no request status. If the shape is fine, the API runs the data checks below against a local copy of Oracle data.

The data checks don't stop at the first problem. Every error found is returned in `validationResults.errorMessages`, with the matching property path at the same index in `validationResults.messageProperties`. Any error rejects the whole request. Where a group of checks below says it stops at the first failure, only the first error in that group is reported.

### Per GraphQL Data Model and Type Resolvers

> Enforced by the GraphQL parser and the data types in the schema.

* Valid JSON data structure.
* Required fields are present. Only `templateProjectNumber`, `projectDescription` and `principalInvestigator` are optional.
* `NonEmptyTrimmedString*` fields are non-blank after trimming and within their maximum length (for example `projectName` ≤ 240 characters).
* `projectStartDate` and `projectFinishDate` are `YYYY-MM-DD` dates.
* `projectType` and `businessUnit` are values of their enums.
* `projectNumber`, `owningOrganization`, `legalEntityCode`, `projectManager` and `principalInvestigator` match their formats.

### Request Header Checks

* `boundaryApplicationName` must be provided.
* The header's `consumerId` must exist and be enabled. On this request the header value is used as sent; it isn't replaced with the consumer ID from your API credentials.
* `consumerTrackingId` must not match a request previously submitted successfully under that `consumerId`. Rejected and `validateOnly` requests aren't saved, so you can reuse their tracking IDs.

The API looks up [feature flags](/6.X%20Integration%20Platform%20Infrastructure/6.5%20Support%20Tables/6.5.2%20Consumer%20Information/HOME?id=consumer-feature-flags) on the mapping with your consumer ID as both the consumer and the source, and the category `PPM Project`. None of them changes the project checks, and the mapping isn't required to exist.

### Data Validation

#### Project

* `projectNumber` must not already be used by a project in Oracle.
* `projectName` must not already be used by a project in Oracle. The match is exact and case-sensitive.
* `owningOrganization` must match a PPM organization code exactly. Unlike PPM chartstring segments, the value isn't cut to 7 characters.

#### Dates

These stop at the first failure.

* `projectFinishDate` must not be before `projectStartDate`.
* `projectStartDate` must not be more than nine months after today. Start dates in the past are allowed.

#### Project Manager

* `projectManager` must match an `ErpUser` by employee ID, and that user must have an email address. The user's `active` flag isn't checked.

#### Template

These stop at the first failure.

* `legalEntityCode` must be a legal entity in Oracle.
* The legal entity, `projectType` and `businessUnit` must together pick out a template project in Oracle.
* If that template is a sponsored project:
  * `principalInvestigator` is required;
  * it must match an `ErpUser` by employee ID, and that user must have an email address.
* `templateProjectNumber`, if provided, must be the number of that template. Leave it out to accept whichever template the API picks.

On a non-sponsored template, `principalInvestigator` isn't validated.

### Values the API Changes Before Submission

The stored request (`actionRequestPayload` on the status) shows the final values, which use the property names expected by the Oracle REST API.

| Field                        | Change                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `header.batchRequest`        | Set to `false`.                                                                                |
| `projectType`                | Underscores become spaces (`Sponsored_Capital` becomes `Sponsored Capital`).                   |
| `owningOrganization`         | The organization code is replaced with the organization's name.                                |
| `templateProjectNumber`      | Set to the number of the template the API picked.                                              |
| `sourceTemplateName`         | Added: the template project's name.                                                            |
| `legalEntity`                | Added: the legal entity's name.                                                                |
| `projectManager`             | Removed, and replaced by `projectManagerEmail`.                                                |
| `principalInvestigator`      | Removed, and replaced by `principalInvestigatorEmail` (blank when no PI was sent).             |

### Checks Not Performed by the API

Oracle may still reject a project that passes the API for these reasons. Any such failure appears in `processingResult` on a later status check.

* `owningOrganization` isn't checked for being enabled or within its effective dates.
* The project manager's and principal investigator's active status isn't checked.
* `businessUnit` isn't checked against `legalEntityCode` beyond picking a template.

### Project Error Messages

<!-- tells: off -->
| Message                                                                                                                                           | Property                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| %s must be a unique project number.                                                                                                               | `payload.projectNumber`                                        |
| %s already exists and must be unique.                                                                                                             | `payload.projectName`                                          |
| The Organization Code %s does not exist.                                                                                                          | `payload.owningOrganization`                                   |
| Project end date %s must not be before the start date %s.                                                                                         | `payload.projectFinishDate`                                    |
| %s must be within nine months of today.                                                                                                           | `payload.projectStartDate`                                     |
| Project manager %s does not exist or is not an active employee.                                                                                   | `payload.projectManager`                                       |
| %s is not a Legal Entity.                                                                                                                         | `payload.legalEntityCode`                                      |
| Legal entity (%s), project type (%s), and business unit (%s) do not return a template project                                                    | `payload.legalEntityCode, payload.projectType, payload.businessUnit` |
| A principal investigator is required when the project template is a sponsored project.                                                           | `payload.principalInvestigator`                                |
| %s does not exist or is not an active employee.                                                                                                   | `payload.principalInvestigator`                                |
| (%s) is not a valid template number the valid template number for legal entity: %s, business unit: %s, and project type: %s is (%s)            | `payload.templateProjectNumber`                                |
<!-- tells: on -->
