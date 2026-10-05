# 004 contracts (delta)  
  
Auth: JWT on all routes below. Errors: `{ error: { code, message } }`.  
  
## Templates (shipped)  
  
- `POST/GET /api/v1/templates`  
- `GET/PATCH/DELETE /api/v1/templates/:id`  
  
## Notifications create (extend)  
  
`POST /api/v1/notifications`  
  
Immediate: no `sendAt` → `202 { status: "queued" }`.  
Scheduled: future `sendAt` → `202 { status: "scheduled", sendAt }`.  
  
P3-C body (preferred):  
  
\`\`\`json  
{  
  "title": "string",  
  "body": "string",  
  "imageUrl": "https://...",  
  "data": { "k": "v" },  
  "sendAt": "2026-04-01T14:30:00.000Z",  
  "targets": \[  
    { "appId": "uuid" },  
    { "appId": "uuid", "topic": "news" }  
  \]  
}
## P3-C Topics (shipped)

`notification_targets.topic` — `text NULL`. NULL = all stored tokens of that
app; non-NULL = one FCM topic on that app. Snapshotted at create.

`POST /api/v1/notifications` body (preferred):

```json
{
  "title": "string",
  "body": "string",
  "imageUrl": "https://...",
  "data": { "k": "v" },
  "sendAt": "2026-04-01T14:30:00.000Z",
  "targets": [
    { "appId": "uuid" },
    { "appId": "uuid", "topic": "news" }
  ]
}
```

`appIds: string[]` — deprecated shorthand for all-tokens targets. Accepted
alone; combining it with `targets` is 422. Duplicate `appId` across targets is
422. Empty target list is 422.

`topic` — 1–64 chars, `^[A-Za-z0-9-_.~%]+$`. A pasted `/topics/` prefix is
stripped. Omitted (or absent) means all tokens.

Immediate: no `sendAt` → `202 { status: "queued" }`.
Scheduled: future `sendAt` → `202 { status: "scheduled", sendAt }`.

Inactive/unknown target app → `422 { error: { code: "INACTIVE_TARGET_APPS",
message, issues: [{ path: ["targets"], inactiveAppIds: [...] }] } }`.

### Responses

`GET /api/v1/notifications` and `GET /api/v1/notifications/:id` include per
target: `appId`, app `name`, `topic` (string or null), and delivery counts.
`targets: [{ appId, topic }]` is the normalized form; `topic` is `null` for an
all-tokens target.

History UI renders the topic name, or "All devices" when null.

### Queue

Job payload carries `topic: string | null`.

`buildPushJobId(notificationId, appId, topic?)` → `push_<notif>_<appId>` for
tokens, `push_<notif>_<appId>_<12-hex-sha256(topic)>` for topics. Cancel
rebuilds these from the snapshotted `notification_targets` rows.

Worker: topic path never queries devices and records 1/0 on success, 0/1 with a
sanitized `deliveries.error` on failure. Token path is unchanged.
