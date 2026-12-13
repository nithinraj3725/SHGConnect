# Database model conventions

## Money

Financial amounts are stored as integer paise in `amountPaise` or
`principalAmountPaise`. Convert an existing frontend INR amount to paise by
multiplying by 100, and convert stored paise to the frontend's INR amount by
dividing by 100. For example, ₹500.00 is stored as `50000`. Integer paise avoids
binary floating-point rounding in financial records.

## Corrections

`amountPaise` is signed and cannot be zero. A positive contribution correction
increases savings; a negative one decreases savings. A positive loan correction
increases principal; a negative one decreases principal. A positive repayment
correction increases repayments (and therefore reduces outstanding principal);
a negative one reverses repayment credit. Corrections reference the original
record using `referenceModel` and ObjectId `referenceId`, and are append-only.

## Frontend field mapping

- Member `memberCode` / `name` map to frontend `id` / `fullName`.
- Contribution `contributionCode` / `contributionDate` / `notes` map to `id` /
  `date` / `remarks`.
- Loan `loanCode` / `transactionCode` map to `id` / `txId`; `term.durationMonths`
  and `term.emiFrequency` map to the corresponding frontend fields.
- Repayment `repaymentCode` / `repaymentDate` / `notes` map to `id` / `date` /
  `remarks`.
- Correction `correctionCode`, `transactionType`, and `referenceId` map to the
  correction identifier, existing correction category, and original transaction
  reference. ObjectId references must be resolved to their public codes in the
  API response adapter.

Member `weeklyContributionAmountPaise` and `groupRole` preserve the mock
member's weekly pledge and group position. Payment-method enums use the labels
already present in the frontend records.

## Contributions API

The admin contribution endpoints accept a member code or ObjectId as `memberId`,
an INR `amount`, a `YYYY-MM-DD` `date`, and optional `paymentMethod` and
`remarks` (also accepted as `notes`). The API derives the group and recorder
from the authenticated admin, converts INR to integer paise, and only records
contributions for active members in that group. Contributions are append-only;
planned weekly contribution amounts on members are not savings transactions.
POST requests require a client-generated UUID v4 `Idempotency-Key`. The key is
scoped to the authenticated group and admin, and is stored with a SHA-256 hash
of the canonical validated payload. Replays with the same payload return the
original contribution; reusing a key with a different payload returns HTTP 409.

## Loans API

The admin loan endpoint accepts a member code or ObjectId as `memberId`, an INR
`amount`, `issueDate`, `durationMonths`, `emiFrequency`, and `purpose`. It also
accepts the existing frontend's optional `interestRate`, `paymentMethod`, and
`notes` fields. The group and disbursing admin always come from authentication.
Amounts are converted to integer paise; interest rate is stored as metadata and
does not accrue or change principal. If `dueDate` is omitted, it is derived from
the issue date and duration.

The available pool is calculated from recorded contributions and contribution
corrections, less outstanding principal calculated from loans, repayments, and
their corrections. A UUID v4 `Idempotency-Key` is required. Loan creation uses a
MongoDB transaction that increments the group's `loanDisbursementLockVersion`,
recalculates the pool inside the transaction, and inserts the loan atomically.
The unique partial index `loan_idempotency_group_user_unique` scopes replay
protection to group and disbursing admin.

## Repayments API

Authenticated admins can record repayments at `POST /api/repayments` with a
loan code or ObjectId as `loanId`, a positive INR `amount`, a `YYYY-MM-DD`
`date`, and optional `paymentMethod` and `remarks` (also accepted as `notes`).
The authenticated group and admin are applied server-side. Repayments are
stored in integer paise, are append-only, and reduce principal only; interest
is not accrued. Outstanding principal is calculated from the original loan,
repayments, and applicable corrections. A repayment that clears the balance
sets the loan status to `closed`.

The endpoint requires a UUID v4 `Idempotency-Key`. The key and SHA-256 hash of
the canonical validated request are stored with the repayment. Replays with the
same payload return the original record; key reuse with a different payload
returns HTTP 409. The unique partial compound index
`repayment_idempotency_group_user_unique` covers `{ groupId, recordedBy,
idempotencyKey }`. Creation runs in a MongoDB transaction and acquires the same
per-group financial lock used for loan disbursements, serializing concurrent
financial writes for that group.

`GET /api/repayments` and `GET /api/repayments/:id` are group-scoped for admins;
member accounts can only see their own repayment records. Repayment history
for one loan is available at `GET /api/loans/:id/repayments`, with the same
admin-group and member-ownership restrictions. Lists accept `page`, `limit`,
and applicable loan, member, payment-method, and date-range filters.

## Unified ledger

`GET /api/ledger` is admin-only and combines persisted contributions, loan
disbursements, repayments, and corrections for the authenticated admin's group.
It accepts `page`, `limit`, `sort` (`asc` or `desc` by transaction date),
`memberId`, `type` (`contribution`, `loan`, `repayment`, or `correction`),
`from`, `to`, and member `search` filters. Unknown query parameters are rejected.
Entries are read from their original financial records; the endpoint does not
store or maintain a duplicate ledger or financial balance. Its `summary` uses
integer-paise calculations over completed contribution records and applicable
corrections, less outstanding principal. Planned weekly contributions and
interest accrual are excluded.

`GET /api/members/:id/ledger` reuses the member statement's ledger rows and
summary. Admins are restricted to their group, and member sessions are
restricted to their own ledger. Corrections are associated with a member through
their referenced contribution, loan, or repayment, including when a correction
does not store a `memberId`.
