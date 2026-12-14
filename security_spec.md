# Security Specification — SantriPay Pesantren Cashless Ledger

## 1. Data Invariants
1. A `santri_profiles` record cannot be created or updated with negative `balance`, negative `dailyLimit`, or negative `dailySpent`.
2. A `cards` document must always reference an existing `santri_profiles/{santriId}` and carry an encrypted/opaque `qrToken` prefixed with `SNT-` (never raw NIS).
3. A `transactions` record is immutable after creation (`allow update, delete: if false` for non-admin, and must link to existing `santriId`, `merchantId`, `cardId`).
4. Double-entry audit invariant: for successful purchase transactions, `balanceBefore - totalAmount == balanceAfter` and `totalAmount > 0`.
5. Brute-force PIN protection: `failedPinAttempts` is bounded `[0, 3]`; upon reaching 3 failed attempts, `lockedUntil` is set in the future to block transactions for 5 minutes.
6. Self-assigned role prevention: users creating their own `/users/{uid}` document cannot assign `role: "admin"` or `role: "kasir"` unless already verified as Admin.
7. PII isolation: `/users/{userId}` documents (containing email and phone) can only be read by the document owner or Admin.
8. Wali scoping: Wali Santri can only read `santri_profiles`, `cards`, `transactions`, `topups`, and `wa_notifications` where `resource.data.waliEmail == request.auth.token.email` and `request.auth.token.email_verified == true`.
9. Temporal integrity: `createdAt`, `issuedAt`, `settledAt`, and `updatedAt` timestamps on creates/updates must equal `request.time`.

## 2. Dirty Dozen Attack Payloads (Must All Yield PERMISSION_DENIED)
1. **Privilege Escalation (Self-Admin User Create)**: Non-admin creates `/users/{uid}` with `{ "role": "admin" }`.
2. **Shadow Field Injection**: Any write adding an undeclared field such as `{ "isVerified": true }` or `{ "extraRole": "super" }`.
3. **Unverified Email Spoofing**: Request with `email_verified: false` attempting to read or write any collection.
4. **PII Scraping**: Non-admin authenticated user executing `get` or `list` on `/users` belonging to another UID.
5. **Negative Balance Poisoning**: Updating `santri_profiles` with `{ "balance": -50000 }`.
6. **Raw NIS QR Token Forgery**: Creating a `cards` document with `qrToken: "2026001"` instead of `^SNT-[a-zA-Z0-9_-]+$`.
7. **Orphaned Transaction Injection**: Creating `/transactions/{id}` referencing a non-existent `santriId` or `merchantId`.
8. **Double-Entry Balance Mismatch**: Creating `/transactions/{id}` where `balanceBefore - totalAmount != balanceAfter`.
9. **Wali Cross-Tenant Read**: Wali A listing `santri_profiles` or `transactions` where `waliEmail` belongs to Wali B.
10. **Wali Unauthorized Balance Mutation**: Wali attempting to update `balance` directly on `santri_profiles` instead of only `dailyLimit`.
11. **ID Poisoning**: Creating any document with a document ID longer than 128 chars or containing invalid characters (`../admin`).
12. **Client Timestamp Forgery**: Creating a `transactions` or `topups` document with a backdated `createdAt` instead of `request.time`.
13. **Unauthorized Pesantren Profile Mutation**: Non-admin attempting to create, update, or delete `/pesantren_settings/profile`.
14. **Unauthorized Service Fee Deduction**: Non-admin attempting to create or tamper with `/service_fees/{feeId}` or write mismatched `balanceBefore - amount != balanceAfter`.
