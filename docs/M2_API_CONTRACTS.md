# M2 Owner API Contracts

All routes are under `/api`. They require an authenticated owner session. Every
mutation also requires the `X-TEJAURA-CSRF: 1` header.

Error envelope:

```json
{ "ok": false, "code": "MACHINE_CODE", "error": "Human-readable reason." }
```

Mission operation errors may also include `clarification_questions`.

## Compile a mission

`POST /api/missions/compile`

Request:

```json
{
  "instruction": "Improve the website landing page accessibility and run the existing tests",
  "project_id": "proj_website",
  "conversation_id": "conv_123",
  "environment": "sandbox",
  "autonomy_level": "L3",
  "priority": 7,
  "deadline_at": "2026-11-23T08:00:00.000Z",
  "workspace_files": [
    {
      "path": "test/landing.test.js",
      "content": "import test from 'node:test'; ..."
    }
  ],
  "test_command": "node --test",
  "idempotency_key": "mission-key-1",
  "parent_mission_id": null
}
```

Rules:

- `instruction` is required, 8–8,000 characters.
- `priority` is optional, clamped to −100…100.
- `deadline_at` must be a valid ISO-8601 timestamp.
- `workspace_files` is optional, maximum 20 files. Paths must be safe relative
  paths. Each file is limited to 200KB.
- `test_command` is optional and limited to safe command characters.
- `project_id`, when supplied, must resolve to a managed project.
- `idempotency_key` makes compilation idempotent per owner.

Response `201` for a new mission, `200` for an idempotent replay:

```json
{
  "ok": true,
  "duplicate": false,
  "mission": {
    "mission_id": "mission_...",
    "status": "compiled",
    "version": 1,
    "mission_type": "web_app",
    "plan": {
      "priority": 7,
      "deadline_at": "2026-11-23T08:00:00.000Z",
      "budget": {
        "max_cost_usd": 0,
        "paid_api_allowed": false,
        "max_steps": 8,
        "max_parallel_tasks": 4
      },
      "workspace_file_count": 1,
      "test_command": "node --test",
      "execution_steps": [],
      "parallel_groups": [["design", "analytics"], ["engineering"], ["qa"]],
      "selected_tools": [],
      "required_permissions": [],
      "approval_checkpoints": [],
      "delegation_requests": []
    }
  },
  "steps": [],
  "plan": {},
  "clarification_questions": [],
  "schedule": null
}
```

If the instruction is ambiguous, `mission.status` is `needs_clarification` and
`clarification_questions` contains concrete questions.

## Start a mission

`POST /api/missions/:id/start`

```json
{ "expected_version": 1 }
```

Response `202`:

```json
{
  "ok": true,
  "mission": { "status": "running", "version": 2 },
  "steps": [],
  "delegation_project_id": "dproj_...",
  "root_task_id": "dtask_..."
}
```

A missing project returns `409 MISSION_PROJECT_REQUIRED`. A stale version returns
`409 VERSION_CONFLICT`.

## Mission detail

`GET /api/missions/:id`

Response:

```json
{
  "ok": true,
  "mission": {},
  "steps": [],
  "events": [],
  "checkpoints": [],
  "progress": {
    "total_steps": 3,
    "succeeded": 1,
    "failed": 0,
    "running": 1,
    "pending": 1,
    "percent_complete": 33,
    "blockers": []
  },
  "delegation_tasks": [],
  "final_report": null
}
```

## Poll mission events

`GET /api/missions/:id/events?after_event_id=0`

```json
{ "ok": true, "events": [] }
```

## Stream mission events

`GET /api/missions/:id/events/stream?after_event_id=0`

Headers: `Content-Type: text/event-stream`, `Cache-Control: no-cache`,
`X-Accel-Buffering: no`. The stream honors `Last-Event-ID` when the query parameter
is absent.

Events:

```text
event: mission.snapshot
data: {"mission":{},"steps":[],"progress":{},"checkpoints":[]}

id: 42
event: mission_event
data: {"event_id":42,"mission_id":"mission_...","event_type":"mission.started","data":{}}

event: mission.terminal
data: {"mission_id":"mission_...","status":"completed","result":{},"error":null}
```

The stream sends a heartbeat comment every 15 seconds and closes after a terminal
status (`completed`, `failed`, `cancelled`). All event data comes from persisted
mission records. The stream does not invent progress.

## Correct a mission

`POST /api/missions/:id/correct`

```json
{
  "instruction": "Use the existing test suite and keep the current navigation",
  "workspace_files": [],
  "test_command": "node --test"
}
```

Corrections are allowed only while the parent mission is `needs_clarification` or
`compiled`. The corrected mission is linked through `parent_mission_id` and both
missions receive correction events.

## Cancel a mission

`POST /api/missions/:id/cancel`

```json
{ "reason": "Owner cancelled the mission." }
```

Cancellation requires an authenticated owner, cancels the delegation tree, marks
non-terminal steps cancelled, writes a checkpoint and audits the action.

## Trigger from an event

`POST /api/missions/trigger`

```json
{
  "instruction": "Research the local AI market and produce a brief",
  "event_id": "event-2026-11-22-001",
  "project_id": null,
  "auto_start": true
}
```

The event ID becomes the idempotency key (`event:<event_id>`).

## Schedules

`GET /api/missions/schedules`

`POST /api/missions/schedules/:id/toggle`

```json
{ "enabled": false }
```

Recurring missions use an idempotent slot key
`msched:<schedule_id>:<next_run_at>`.

## Context

`POST /api/context`

```json
{
  "scope": "project",
  "project_id": "proj_a",
  "mission_id": null,
  "conversation_id": null,
  "title": "Launch positioning",
  "content": "Project A targets local-first small businesses.",
  "tags": ["launch", "positioning"],
  "sensitivity": "internal",
  "source": "owner",
  "confidence": 0.8
}
```

`PATCH /api/context/:id` accepts `expected_version`, `title`, `content`, `tags`,
`sensitivity` and `confidence`.

`GET /api/context/retrieve?q=launch%20positioning&project_id=proj_a&limit=8`

Response:

```json
{
  "ok": true,
  "selection": {
    "entries": [],
    "total_chars": 0,
    "truncated": false,
    "excluded": [{ "entry_id": "ctx_...", "reason": "project_isolation" }]
  }
}
```

Secret-like content returns `400 CONTEXT_SECRET_FORBIDDEN`.

## Tools

`GET /api/tools`

```json
{
  "ok": true,
  "tools": [],
  "verification": [
    {
      "tool_id": "repo_inspector",
      "registered": true,
      "enabled": true,
      "input_schema_present": true,
      "output_schema_present": true,
      "available": true,
      "reason": null
    }
  ]
}
```

## Providers

`POST /api/providers`

```json
{
  "provider_type": "openai_compatible",
  "name": "Owner-controlled gateway",
  "base_url": "http://127.0.0.1:11434/v1",
  "auth_secret_name": "OWNER_GATEWAY_TOKEN",
  "model_ids": ["local-model"],
  "declared_capabilities": ["chat", "text_generation"],
  "model_metadata": {
    "local-model": {
      "declared_capabilities": ["chat", "text_generation"],
      "context_length": 8192
    }
  },
  "enabled": true
}
```

Paid hosts return `400 PAID_THIRD_PARTY_API_FORBIDDEN`. Raw credentials in
`auth_secret_name` return `400 INVALID_PROVIDER_SECRET_NAME`.

`POST /api/providers/:id/health-check`

`POST /api/providers/:id/verify`

```json
{ "model_id": "local-model" }
```

`POST /api/providers/route`

```json
{
  "task_id": "task_1",
  "required_capabilities": ["chat"],
  "min_context_length": 4096,
  "preferred_provider_id": "prov_...",
  "preferred_model_id": "local-model",
  "allow_queue": false
}
```

A remote decision returns `decision: "approval_required"` and
`paid_api_fallback_used: false`.

`POST /api/providers/invoke`

```json
{
  "routing": {
    "task_id": "task_1",
    "required_capabilities": ["chat"],
    "min_context_length": 4096
  },
  "inference": {
    "messages": [{ "role": "user", "content": "Say OK." }],
    "max_tokens": 16
  },
  "approval_id": "apr_..."
}
```

Remote invocation without a valid owner approval returns `409` with
`APPROVAL_REQUIRED`.

## Runtime

`GET /api/runtime/status`

`POST /api/runtime/pause`

```json
{ "reason": "Emergency pause requested by owner." }
```

`POST /api/runtime/resume`

`POST /api/runtime/tick`

Response:

```json
{
  "ok": true,
  "report": {
    "paused": false,
    "processed_tasks": 6,
    "completed_tasks": 4,
    "failed_tasks": 0,
    "waiting_for_approval": 0,
    "reconciled_missions": 2,
    "triggered_schedules": 0,
    "duration_ms": 120,
    "errors": []
  }
}
```

## Mission metrics

`GET /api/missions/metrics`

Returns mission counts by status, active/completed/failed totals, average compile
and execution time, average steps per mission, queue metrics, provider health and
usage, and runtime status.
