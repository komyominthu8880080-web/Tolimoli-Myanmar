# Chat migration compatibility gate

Reviewed development-branch source: js/app-core.js (sendChatMessageItem and keyword auto reply), js/ui-features.js (read receipts, typing, reactions, unsend, smart cards, coupon creation and live cart).

| Existing behavior | Required secure replacement |
|---|---|
| sender, timestamp, timeStr, mediaUrl, mediaType | Server-derived sender/time; preserve renderer fields; validated media references |
| Client keyword bot reply | Server-controlled bot role; never accept role from customer |
| lastMessage, lastUpdate, lastSender | Update atomically with message |
| Read receipts | Only authorized recipient can acknowledge; server timestamp |
| Typing | Own role only; short-lived presence |
| Reactions | Per-user reaction state, not shared toggle |
| Edit/unsend | Author ownership and explicit moderation policy |
| Product cards | Admin authorization and catalog lookup |
| Coupon cards and creation | Admin authorization; atomic coupon creation and message |
| Live cart every 8 seconds | Owner-only update; bounded fields; never trust prices for checkout |
| Telegram smart-card sync | Server-only delivery after authorization; escape markup |

Current QA fixture uses chats/{id}, not production support_chats/{id}. Existing renderer expects sender and timestamp, not role and createdAt alone. Do not publish restrictive rules until all client write paths have migrated and compatibility tests pass. Media upload, payment QR, voice, Telegram webhook and historical records require further source review. No production data or credentials needed for these checks.
