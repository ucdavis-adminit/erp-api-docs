# 3.2.3.7 ERP User Role

<!--BREAK-->
### Action Request: `ErpUserRole`

#### Overview

This request lets an approved boundary application add roles to, or remove roles from, an Oracle user account, along with the data access values attached to each role. One request covers one user and can carry several role changes.

Only consumers set up for it can use this request. Unlike the other action requests, the API doesn't yet check the payload against Oracle data: if the header passes and your consumer is allowed, the request is accepted and sent on. Problems with the user, roles or data access values show up later in `processingResult` on a status check. See [Validations](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.7%20ERP%20User%20Role/HOME?id=erpuserrole-api-validations).

#### Access Controls

* `erpUserRoleRequest` and the status queries require the `erp:writer-role` role.
* Your consumer must also have an enabled consumer mapping with the category `Oracle Role`. Ask the integration team to set this up.

Reading current role assignments (`erpUserRoleByUserId`, `erpUserRoleByUserIdAndRole`, `erpUserRoleSearch`) needs `erp:reader-role`. The `erpRole*` lookups need `erp:reader-refdata`.

#### Basic Use

1. Call `erpUserRoleRequest` with an `ErpUserRoleRequestInput` payload.
2. The GraphQL server checks the structure, required fields, enum values and maximum lengths. Problems here come back in the standard GraphQL `errors` array.
3. The API checks the header and that your consumer may submit role requests.
4. If either check fails, the response has `requestStatus.requestStatus = REJECTED` and the errors are in `validationResults`. Nothing is saved.
5. Otherwise the request is saved with status `PENDING` and the response includes a `requestId`.
6. Later, call `erpUserRoleRequestStatus` with the `requestId` (or one of the other status queries) to see whether Oracle applied the changes.

Header behavior specific to this request:

* `consumerId` is always replaced with the consumer ID from your API credentials.
* `validateOnly: true` runs the checks and returns `VALIDATED` when they pass, without saving the request.

#### Operations

##### `erpUserRoleRequest`

> Requests changes to a user's roles in Oracle. Returns the request status and any validation errors.

* **Parameters**
  * `data : ErpUserRoleRequestInput!`
* **Returns**
  * `ErpUserRoleRequestStatusOutput!`

##### `erpUserRoleRequestStatus`

> Gets the status of a previously submitted request by the API-assigned request ID.

* **Parameters**
  * `requestId : UUID!`
* **Returns**
  * `ErpUserRoleRequestStatusOutput`

##### `erpUserRoleRequestStatusByConsumerTracking`

> Gets the status of a previously submitted request by the `consumerTrackingId` you sent in the header.

* **Parameters**
  * `consumerTrackingId : String!`
* **Returns**
  * `ErpUserRoleRequestStatusOutput`

##### `erpUserRoleRequestStatusByConsumerReference`

> Gets the status of all requests submitted with the given `consumerReferenceId`.

* **Parameters**
  * `consumerReferenceId : String!`
* **Returns**
  * `[ErpUserRoleRequestStatusOutput!]!`

##### `erpUserRoleRequestStatusByBatchId`

> Gets the status of all requests submitted with the given `batchId`.

* **Parameters**
  * `batchId : UUID!`
* **Returns**
  * `[ErpUserRoleRequestStatusOutput!]!`

#### Supporting Lookup Operations

| What you need                         | Operation(s)                                                   |
| ------------------------------------- | -------------------------------------------------------------- |
| Role codes and names                  | `erpRole`, `erpRoleByName`, `erpRoleAll`, `erpRoleSearch`      |
| A user's current roles                | `erpUserRoleByUserId`, `erpUserRoleByUserIdAndRole`            |
| A user's current data access values   | `erpUserRoleDataAccess*` queries                               |

#### Request Object Data Types

* Main Object: `ErpUserRoleRequestInput`
  * `header` : [`ActionRequestHeaderInput`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequestheaderinput)!
  * `payload` : `ErpUserRoleInput`!

##### `ErpUserRoleInput`

| Property Name | GraphQL Type               | Notes                                                       |
| ------------- | -------------------------- | ----------------------------------------------------------- |
| userId        | ErpUserId!                 | The user's Oracle user ID, which matches their UCD computing account. |
| roles         | [ErpUserRoleRolesInput!]!  | The role changes to make.                                   |

##### `ErpUserRoleRolesInput`

| Property Name    | GraphQL Type                   | Notes                                                                                     |
| ---------------- | ------------------------------ | ----------------------------------------------------------------------------------------- |
| requestType      | ErpUserRoleRequestType!        | `ADD` or `REMOVE`.                                                                        |
| roleCodeOrName   | NonEmptyTrimmedString100!      | The role's code or name.                                                                  |
| dataAccessValues | [ErpUserRoleDataAccessInput!]  | On `ADD`, the values to give the user within the role. Ignored on `REMOVE`, which removes all of the user's values for the role. |

##### `ErpUserRoleDataAccessInput`

| Property Name     | GraphQL Type                 | Notes                                    |
| ----------------- | ---------------------------- | ---------------------------------------- |
| dataSecurityType  | ErpUserRoleDataAccessType!   | See the list below.                      |
| dataSecurityValue | NonEmptyTrimmedString255!    | The value within that type, such as a business unit or ledger name. |

`ErpUserRoleDataAccessType` values: `Academic_Organization`, `Academic_Organization_by_Campus`, `All`, `Asset_Book`, `Award_Organization_Hierarchy`, `Business_Unit`, `Campus`, `Collaboration_Document`, `Control_Budget`, `Cost_Organization`, `Data_Access_Set`, `Intercompany_Organization`, `Inventory_Organization`, `Item_Organization`, `Ledger`, `Legal_Entity`, `Manufacturing_Plant`, `Project_Organization_Classification`, `Reference_Data_Set`.

#### Response Objects

* `ErpUserRoleRequestStatusOutput`
  * `requestStatus` : [`ActionRequestStatus`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=actionrequeststatus)!
  * `processingResult` : [`ProcessingResult`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=data-object-processingresult)
  * `validationResults` : [`ValidationResponse`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME?id=validationresponse)


<!--BREAK-->
## ErpUserRole API Validations

### Per GraphQL Data Model and Type Resolvers

> Enforced by the GraphQL parser and the data types in the schema.

* Valid JSON data structure.
* `userId` and `roles` are present, and each role has `requestType` and `roleCodeOrName`.
* `requestType` and `dataSecurityType` are values of their enums.
* `roleCodeOrName` is non-blank and at most 100 characters; `dataSecurityValue` is non-blank and at most 255.

### Request Header Checks

* `boundaryApplicationName` must be provided.
* The consumer must exist and be enabled. The header's `consumerId` is replaced with the one from your API credentials before this check.
* `consumerTrackingId` must not match a request previously submitted successfully under your consumer. Rejected and `validateOnly` requests aren't saved, so you can reuse their tracking IDs.

### Consumer Permission

* Your consumer must have an enabled consumer mapping with the category `Oracle Role`. The mapping's source doesn't matter.

This error has no property path, so its entry in `validationResults.messageProperties` is empty.

### Checks Not Performed by the API

The API doesn't check the payload against Oracle data. Each of the following is left to Oracle, and a failure appears in `processingResult` on a later status check:

* that `userId` exists or is active;
* that each role exists;
* that a role being added isn't already assigned, or that a role being removed is assigned;
* that data access values exist for their type.

### ErpUserRole Error Messages

| Message                                                  | Property |
| -------------------------------------------------------- | -------- |
| Consumer is not allowed to submit Role update requests   | (none)   |
