# LigtasNet Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Role Isolation**: A user's `role` in `/users/{uid}` may only be `'resident'` on self-registration unless the user's verified email matches an admin-issued `/role_assignments/{email}` record or the bootstrapped admin (`markanthonytabirara3@gmail.com`).
2. **PII Isolation**: User profiles (`/users/{uid}`) contain email addresses and purok locations; `get` and `list` access is restricted strictly to the profile owner or System Admin.
3. **Resident Incident Ownership**: Residents may create `/incidents/{incidentId}` only with `authorUid == request.auth.uid` and `status == 'pending'`. Only BDRRMC Duty Officers, Approvers, or System Admins may transition status (`verified`, `escalated`, `resolved`), and resolved incidents are terminally locked except for System Admin overrides.
4. **Human-in-the-Loop Alert Gate**: Only Authorized Approvers (`role == 'approver'`) or System Admins may publish or supersede `/alerts/{alertId}`.
5. **Immutable Audit Trail**: `/audit_logs/{logId}` supports append-only creation with `actorUid == request.auth.uid` and `createdAt == request.time`; updates and deletes are strictly forbidden.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Privilege Escalation Create**: Unprivileged user creates `/users/{uid}` with `role: "admin"`.
2. **Role Self-Upgrade Update**: Resident updates own `/users/{uid}` changing `role` to `"approver"`.
3. **PII Scraping**: Resident executes `list` or `get` on another user's `/users/{otherUid}`.
4. **Shadow Field Injection**: User creates `/incidents/inc1` with extra ghost field `isAdminApproved: true`.
5. **Identity Spoofing**: User creates `/incidents/inc1` with `authorUid: "other_user_uid"`.
6. **Status Shortcutting**: Resident creates `/incidents/inc1` with `status: "verified"`.
7. **Terminal State Bypass**: Duty officer updates an already `"resolved"` incident back to `"pending"`.
8. **Unauthorized Alert Broadcast**: Resident or Duty Officer attempts to create `/alerts/alt1`.
9. **Timestamp Forgery**: User creates `/audit_logs/log1` with backdated client `createdAt`.
10. **Audit Tampering**: Admin attempts to `update` or `delete` `/audit_logs/log1`.
11. **ID Poisoning**: User attempts to create `/incidents/` with oversized 200-char or invalid-character ID.
12. **Unverified Email Spoofing**: User with `email_verified: false` attempts any write or read.
