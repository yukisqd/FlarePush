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