# EchoRemind Security Specification

## Data Invariants
- A reminder MUST belong to a valid authenticated user.
- A reminder MUST have a task (string, max 500 chars).
- A reminder MUST have a future (or current) timestamp for the scheduled time.
- Users can ONLY see, update, or delete their own reminders.

## The "Dirty Dozen" Payloads (Testing Denial)
1. **Unauthorized Create**: Create a reminder with `userId` of another user.
2. **Junk ID**: Create a reminder with a 1MB string as the document ID.
3. **Shadow Field update**: Update a reminder to include `isAdmin: true`.
4. **Identity Spoof**: Update `userId` of an existing reminder to take ownership of it (blocked by immutability check).
5. **Blanket Read**: Query `/reminders` without a `where` filter (blocked by list rule requiring `resource.data.userId`).
6. **Future Spoof**: Set `createdAt` to a date in the past/future manually (blocked by `request.time` check).
7. **Long Task**: Create a reminder with a task longer than 500 characters.
8. **Malicious Status**: Set status to `deleted` or something not in the enum.
9. **No Auth**: Attempt any write while signed out.
10. **Unverified Email**: Attempt any write with an unverified email account.
11. **Orphaned Update**: Update a reminder that doesn't exist.
12. **State Shortcut**: Transition a reminder from `pending` to `completed` while also changing the `task` content (blocked by `affectedKeys` logic).

## Red Team Audit Results
| Collection | Identity Spoofing | State Shortcutting | Resource Poisoning | Status |
|---|---|---|---|---|
| reminders | Prevented via `auth.uid` check | Prevented via `affectedKeys` | Prevented via `isValidId` and size checks | PASS |
