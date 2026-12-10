# 3.2.3 Action Requests

<!--BREAK-->
### Action Requests Supported

#### Common Operations

* [Common Types](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.0%20Common%20Types/HOME)
  * Input and output types common across ERP Action Requests.

#### General Ledger

* [`GlJournal`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.1%20GL%20Journal/HOME)
  * Combined GL/PPM Journal import

#### Supply Chain Management / PTP

* [`ScmPurchaseRequisition`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.3%20SCM%20Requisition/HOME)
  * Creation of new purchasing requisitions
* [`ScmInvoicePayment`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.2%20SCM%20Payment/HOME)
  * Creation of PO Invoice and Non PO Payment Requests

#### Accounts Receivable

* [`ArInvoice`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.4%20AR%20Invoice/HOME)
  * AR Invoices

#### Project and Portfolio Management (PPM)

* [`PpmAward`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.5%20PPM%20Award/HOME)
  * Creation of sponsored awards
* [`PpmProject`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.6%20PPM%20Project/HOME)
  * Creation of projects from a template

#### Users and Security

* [`ErpUserRole`](/3%20GraphQL%20API/3.2%20Oracle%20ERP%20Data%20Server/3.2.3%20Action%20Requests/3.2.3.7%20ERP%20User%20Role/HOME)
  * Adding and removing a user's Oracle roles and data access


![diagram](action-request-flow.1-request.svg)

![diagram](action-request-flow.2-processing.svg)

![diagram](action-request-flow.3-status.svg)