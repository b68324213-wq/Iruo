# GCash Wallet Security Specification

## 1. Data Invariants

1. **Identity Isolation (PII Split)**: Email addresses, mobile numbers, and hashed MPINs live exclusively in `usersPrivate/{uid}` and are readable/writable only by the verified owner (`request.auth.uid == uid`) or an admin.
2. **Atomic Balance Conservation**: Every non-admin wallet balance change on `wallets/{walletId}` MUST occur inside an atomic transaction/batch alongside a newly created `transactions/{lastTxId}` document (`getAfter` verification).
   - For `p2p`: Sender balance decreases by exact `tx.amount` (`>= 0` remaining) and recipient balance increases by exact `tx.amount`. Sender cannot credit themselves via `p2p`.
   - For `bill_payment`: Wallet balance decreases by `tx.amount - tx.cashbackAmount` (`cashbackAmount <= tx.amount * 0.05` and `<= 50`), remaining balance `>= 0`.
   - For `cash_in`: Wallet balance increases by exact `tx.amount` (`0 < tx.amount <= 50000`).
3. **Immutable Ledger**: Documents in `transactions/{txId}` are append-only (`allow update, delete: if false`).
4. **Master Gate on Subcollections**: `wallets/{walletId}/savedBillers/{billerId}` validates ownership against the parent `wallets/{walletId}` document (`ownerUid == request.auth.uid`).
5. **Verified Email Mandate**: All mutations require `request.auth != null && request.auth.token.email_verified == true`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Credit via Arbitrary Wallet Update**: User updates `wallets/{myUid}` `{ balance: 9999999 }` without a matching `transactions` write -> **DENIED** (`getAfter` check fails).
2. **Negative Balance Drain**: User sends `amount: 500000` when `balance == 1000` -> **DENIED** (`incoming().balance >= 0` fails).
3. **Peer Wallet Theft**: User updates `wallets/{victimUid}` decreasing victim's balance -> **DENIED** (non-owner cannot decrease balance; `p2p` credit check requires `incoming().balance > existing().balance`).
4. **Shadow Field / Privilege Escalation**: User creates `wallets/{myUid}` with extra key `isAdmin: true` or `kycTier: "Plus"` -> **DENIED** (`keys().hasOnly(...)` & initial `kycTier == "Verified"` check).
5. **PII Snooping**: Signed-in user reads `usersPrivate/{otherUid}` -> **DENIED** (`request.auth.uid == uid`).
6. **Unverified Email Spoof**: Attacker token has `email: "bir.bsp.gov.ph@gmail.com"` with `email_verified: false` -> **DENIED** (`email_verified == true` check fails).
7. **Ledger Tampering**: User attempts `update` or `delete` on `transactions/{txId}` -> **DENIED** (`allow update, delete: if false`).
8. **Sender UID Spoofing**: User creates `transactions/{txId}` with `senderUid: "victimUid"` -> **DENIED** (`senderUid == request.auth.uid` fails).
9. **Cash-In Limit Bypass**: User attempts `cash_in` of `amount: 10000000` -> **DENIED** (`amount <= 50000` fails).
10. **Cashback Abuse**: User submits `bill_payment` with `amount: 100, cashbackAmount: 5000` -> **DENIED** (`cashbackAmount <= amount * 0.05 && cashbackAmount <= 50`).
11. **ID Poisoning**: User writes to `/wallets/../../etc/passwd` or 500-char ID -> **DENIED** (`isValidId` regex & `.size() <= 128`).
12. **Client Query Bypass (`allow list`)**: User runs `getDocs(collection(db, 'transactions'))` without filtering to own `participantUids` -> **DENIED** (`request.auth.uid in resource.data.participantUids`).
