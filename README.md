# FlowLite

FlowLite is a small visual workflow builder. You drag steps onto a canvas, connect them, set up each one in a sidebar, and run the workflow against some test data. The canvas then lights up the route the run took, step by step, and the run panel shows what each step did and what it logged.

![A sample workflow after a run: the steps it took are numbered in order and the branch it skipped is faded](docs/screenshots/run-trace.png)

## Why it exists

A lot of everyday logic is a handful of if/else decisions: send large orders to finance, page on-call for urgent tickets, raise an alert when a fridge gets too warm. Writing code for each one is overkill, and full automation platforms are a lot to learn for a three-step rule. FlowLite keeps the scope small on purpose. It has four step types, a validator that tells you exactly what is missing, and an execution engine you can read in one sitting and extend with a new step type in a single class.

## Features

- Drag-and-drop editor built on React Flow. Steps can also be added by clicking them in the palette, and new steps land in the nearest free spot instead of stacking.
- Four step types: Start (holds the test input), Condition (Yes/No branch on a field), Log message (writes to the run log, with `{{field}}` placeholders) and End (records an outcome).
- A settings sidebar for the selected step. Condition fields are suggested from the Start step's test input, and log messages have one-click field insertion.
- Live validation while you edit. Problems are counted in the toolbar, marked on the step they belong to, and listed in a popover; clicking one jumps to the step.
- Running saves the workflow first, then plays back the route on the canvas. Steps that ran get a numbered badge in run order, edges that were taken light up, and steps off the route fade.
- A run panel with the ordered steps, a timestamped log, the input used, and the last 20 runs of the workflow.
- Runs fail clearly when the data doesn't fit: a missing field or a non-numeric value in a numeric comparison marks that step as failed and explains why.
- Workflows are saved as JSON in the database and can be exported to and imported from `.flowlite.json` files.
- Optimistic locking: saving over a newer version of a workflow is refused with a clear message instead of silently overwriting it.
- Unsaved-change protection when switching workflows or closing the tab, and keyboard shortcuts (Ctrl/Cmd+S to save, Ctrl/Cmd+Enter to run).
- Responsive layout: below 1280 px the settings become a drawer, and below 1024 px the workflow list and palette do too.
- Three sample workflows are loaded on first start.

| Step settings and the run log | Validation problems |
| --- | --- |
| ![Condition settings next to a finished run's log](docs/screenshots/step-settings.png) | ![The problems popover listing an unconnected exit and a missing field](docs/screenshots/validation.png) |

| A failed run | Mobile |
| --- | --- |
| ![A run that stopped at a condition because the temperature was text](docs/screenshots/failed-run.png) | <img src="docs/screenshots/mobile.png" alt="The editor on a phone after a run" width="260"> |

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Flow (`@xyflow/react` 13), TanStack Query, lucide icons |
| Backend | Java 21, Spring Boot 4.2 (Web MVC, Data JPA, Validation, Actuator), Flyway |
| Database | PostgreSQL 17 in Docker; a local H2 file when running the API on its own |
| Tests | JUnit 5 with MockMvc, Vitest with Testing Library, Playwright |
| Delivery | Docker Compose (PostgreSQL, API, nginx serving the app), GitHub Actions |

## Architecture

```
Browser ──> nginx (frontend container)
              ├── /          static React app
              └── /api/*  ──> Spring Boot API ──> PostgreSQL
```

### Backend

```
backend/src/main/java/com/flowlite
├── workflow/      Workflow entity, JSON definition records, CRUD service and controller
├── validation/    WorkflowValidator, ValidationIssue, ValidationReport
├── engine/        WorkflowEngine, NodeHandler interface, registry, run result types
│   ├── handler/   StartNodeHandler, ConditionNodeHandler, LogNodeHandler, EndNodeHandler
│   └── expression/ field paths, condition operators, {{placeholder}} rendering
├── run/           Run history entity, RunService, RunController
├── sample/        Loads the bundled sample workflows into an empty database
└── common/        Problem-detail error handling, clock
```

The workflow graph is stored as one JSON document per workflow (`nodes` and `edges`), so the database schema does not change when a step type gains a setting. Each step type is a Spring bean implementing `NodeHandler`:

```java
public interface NodeHandler {
    NodeType type();
    List<String> exits();                                 // "" for one exit, "true"/"false" for a condition
    List<ValidationIssue> validateConfig(WorkflowNode node);
    NodeOutcome execute(WorkflowNode node, ExecutionContext context);
}
```

The validator and the engine only talk to handlers through `NodeHandlerRegistry`; neither has a `switch` on step type. Adding a step type means adding an enum value and one handler class. The registry refuses to start if a type has no handler or two.

Validation runs in two layers. Graph rules (exactly one Start, at least one End, every exit connected exactly once, nothing leading into Start, no loops, warnings for steps Start can't reach) live in `WorkflowValidator`. Settings rules (a condition needs a valid field path and a numeric value for numeric comparisons, a log step needs a message) live in each handler. Drafts can be saved with errors; only running requires a clean report, and the API answers a run of an incomplete workflow with `422` and the full report.

The engine walks from Start, asks each handler which exit to take, and follows the single edge on that exit. Because loops are rejected up front, every run ends at an End step or at the first failing step. A configurable step limit (`flowlite.engine.max-steps`) guards against bugs in future step types anyway. Each run returns the ordered steps, a status for every node (including skipped ones), the edges taken and the log, and is stored with the input it used.

### Frontend

```
frontend/src
├── api/          fetch client with problem-detail errors, endpoints, TanStack Query hooks
├── workflow/     pure logic: graph <-> definition conversion, connection rules, file format, run trace
├── editor/       Workspace, Canvas, step and edge views, Inspector, RunPanel, Topbar
│   └── useWorkflowEditor.ts  graph state, dirty tracking, debounced validation, save and run
├── components/   Button, Field, Toast, ConfirmDialog, status icons
└── hooks/        hash routing, debouncing, reduced-motion preference
```

Run results and validation problems are not stored in React Flow's node data. They are passed to the step and edge views through a context, so drawing a trace or a red badge never marks the workflow as changed. Unsaved changes are detected by comparing a normalized signature of the workflow with the last saved one, and a second signature that ignores layout decides whether a run still matches the graph: moving a step keeps the trace, changing a condition clears it.

The design notes (palette, type, shape language) are in [docs/DESIGN.md](docs/DESIGN.md).

### REST API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/workflows` | List workflows with step count and last run status |
| `POST` | `/api/workflows` | Create a workflow (`201`, drafts with errors are allowed) |
| `GET` | `/api/workflows/{id}` | Workflow with its definition, version and validation report |
| `PUT` | `/api/workflows/{id}` | Update; send `version` to get `409` on a stale save |
| `DELETE` | `/api/workflows/{id}` | Delete the workflow and its runs |
| `POST` | `/api/workflows/validate` | Validate an unsaved definition |
| `POST` | `/api/workflows/{id}/runs` | Run the saved workflow, optionally with `{"input": {...}}` |
| `GET` | `/api/workflows/{id}/runs` | Last 20 runs, newest first |

Errors use RFC 9457 problem details. Request validation errors add a `fields` map, and a blocked run adds a `validation` report.

## Getting started

### With Docker Compose

You need Docker with Compose v2.

```bash
git clone https://github.com/moukh-tari/flowlite.git
cd flowlite
docker compose up --build
```

Open http://localhost:8081. The three sample workflows are loaded into the empty database on first start. To change the port or database credentials, copy `.env.example` to `.env` and edit it. `docker compose down -v` removes the database volume.

### Running locally

You need Java 21, Maven 3.9+ and Node.js 22. No database server is needed: the API stores its data in an H2 file under `backend/data/`.

```bash
# Terminal 1: the API on http://localhost:8080
cd backend
mvn spring-boot:run

# Terminal 2: the app on http://localhost:5173 (proxies /api to port 8080)
cd frontend
npm install
npm run dev
```

To run the API against PostgreSQL instead, set `DATABASE_URL`, `DATABASE_USERNAME` and `DATABASE_PASSWORD`. Set `FLOWLITE_SAMPLES=false` to start with an empty list. To point the dev server at an API elsewhere, set `FLOWLITE_API`.

### Workflow files

Exported files have the same shape as the API's create body:

```json
{
  "name": "Cold chain temperature alert",
  "description": "Raises an alert when a medicine fridge reads above 8 °C.",
  "definition": {
    "nodes": [
      { "id": "start", "type": "START", "label": "Sensor reading", "position": { "x": 0, "y": 170 },
        "config": { "input": { "sensor": { "id": "FRIDGE-03", "celsius": 9.4 } } } },
      { "id": "too-warm", "type": "CONDITION", "label": "Above 8 °C?", "position": { "x": 300, "y": 150 },
        "config": { "field": "sensor.celsius", "operator": "GREATER_THAN", "value": "8" } }
    ],
    "edges": [
      { "id": "e-start-too-warm", "source": "start", "target": "too-warm", "sourceHandle": "" }
    ]
  }
}
```

The full sample workflows are in [backend/src/main/resources/samples](backend/src/main/resources/samples) and can be imported with the Import button. Condition operators are `EQUALS`, `NOT_EQUALS`, `GREATER_THAN`, `GREATER_OR_EQUAL`, `LESS_THAN`, `LESS_OR_EQUAL`, `CONTAINS`, `IS_EMPTY` and `IS_NOT_EMPTY`. Log levels are `INFO`, `WARN` and `ERROR`.

## Tests

```bash
# Backend: validator, engine, operators, templates, samples and the REST API on in-memory H2
cd backend && mvn test

# Frontend unit and component tests
cd frontend && npm test

# End-to-end: starts the API on :8090 with a fresh in-memory database and a production build on :5174
cd frontend && npx playwright install chromium && npm run test:e2e
```

To run the end-to-end tests against the Docker stack instead, start it with a fresh volume and set `E2E_BASE_URL=http://localhost:8081`. `npm run screenshots` regenerates the images in `docs/screenshots` the same way.

| Suite | Tests | What it covers |
| --- | --- | --- |
| JUnit | 89 | Every validation rule, branch and failure paths in the engine, each condition operator, placeholder rendering, all three samples, CRUD, version conflicts, size limits, run history and error responses |
| Vitest | 64 | Graph conversion and change detection, connection rules, step placement, file import errors, run trace playback, API client errors, run panel, problems popover and step settings |
| Playwright | 9 | Running a sample, building and running a workflow from scratch, blocked runs, failed runs, export and import, discarding changes, deleting, removing a connection |

GitHub Actions runs all three suites on every push and pull request.

## Project structure

```
flowlite
├── backend/              Spring Boot API (Dockerfile, pom.xml, src/)
├── frontend/             React app (Dockerfile, nginx.conf, e2e/, src/)
├── docs/                 DESIGN.md and screenshots
├── docker-compose.yml    PostgreSQL, API and app
├── .env.example          Optional Compose settings
└── .github/workflows/    CI
```

## Limitations and future improvements

- Steps can read the run input but not change it. A "Set field" step would let one step feed the next.
- Runs are synchronous and finish in milliseconds. Steps that call other systems (HTTP requests, email) would need a job queue and runs that report progress.
- There are no user accounts; anyone who can reach the app can edit every workflow.
- Undo and redo on the canvas, and auto-layout for imported workflows, are not built yet.
- Text comparisons are case-sensitive. A case-insensitive option on the condition step would help with messy input.

## License

[MIT](LICENSE)
