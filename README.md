<img src="docs/brand/banner.webp" alt="Takt: it does four of the five jobs that every production order brings. The app on two phones, on a paper map of Malaysia." width="100%">

[![CI](https://github.com/khh4lid/Khaled-SuDu-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/khh4lid/Khaled-SuDu-AI/actions/workflows/ci.yml)

**Takt is a production order dashboard for factories**, built with Vue 3, Node.js and SQLite by Khaled Waleed for the SuDu AI Full Stack Engineer pre-task.

<a href="https://cdn.jsdelivr.net/gh/khh4lid/Khaled-SuDu-AI@db4e2ea/docs/media/takt-film.mp4"><img src="docs/media/preview.webp" alt="Preview of the film: a ball of paper opens into a map of Malaysia, orders pile up, and Takt sorts them out" width="100%"></a>

**[Watch the film](https://cdn.jsdelivr.net/gh/khh4lid/Khaled-SuDu-AI@db4e2ea/docs/media/takt-film.mp4)** (90 seconds, with sound). Every screen in it is the real app.

| | | |
|---|---|---|
| [The problem](#the-problem) | [Where each requirement is met](#where-each-requirement-is-met) | [Splitting into services](#splitting-into-services) |
| [Run it](#run-it) | [Architecture](#architecture) | [Testing strategy](#testing-strategy) |
| [See it](#see-it) | [Technical choices](#technical-choices) | [Assumptions and limits](#assumptions-and-limits) |
| [How the ranking works](#how-the-ranking-works) | [API](#api) | [For non-technical readers](#for-non-technical-readers) |
| | [Scalability](#scalability) | [AI Usage Log](#ai-usage-log) |

## The problem

| One order is easy. Forty are a pile. | Takt keeps the pile sorted. |
|---|---|
| ![A desk covered in production orders and sticky notes, with the words: it piles up](docs/brand/problem.webp) | ![One yellow job tag: start this next, with the reason and a start button](docs/brand/solution.webp) |

Every production order brings five small jobs. Someone types it in, works out how urgent it is, keeps an eye on the date, tells everyone about changes, and decides when to start. **Takt does the first four and leaves the fifth to a person.**

![Five jobs: enter, rank, watch and tell are done by the software, which is four of five or 80%. Decide stays with a person.](docs/brand/steps.webp)

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer. There is no database to install and nothing to configure.

```bash
git clone https://github.com/khh4lid/Khaled-SuDu-AI.git
cd Khaled-SuDu-AI
npm install
npm run dev
```

Open **http://localhost:5173** and press **Sign in**. The demo account is already filled in, and the database fills itself with 44 orders dated around today.

**Prefer Docker?** Run `docker compose up` and open http://localhost:4100.

<details>
<summary>All commands, settings and deployment</summary>

| Command | What it does |
|---|---|
| `npm run dev` | API on port 4100 and dashboard on port 5173, both reloading as you edit |
| `npm run build`, then `npm start` | Production build, served by the API on port 4100 |
| `npm test` | Unit, API and component tests |
| `npm run coverage` | How much of the code those tests reach |
| `npm run test:e2e` | Browser and accessibility tests, in your installed Chrome |
| `npm run check` | Linting, type checks, tests and build: what CI runs |
| `npm run seed` | Resets the database to fresh demo orders |
| `npm run bench` | Measures the API with 100,000 orders |

Every setting has a default. [`backend/.env.example`](backend/.env.example) lists them.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/khh4lid/Khaled-SuDu-AI)

[`render.yaml`](render.yaml) sets up one free web service that serves both the API and the dashboard, with a generated secret. The free plan has no permanent disk, so the demo data reloads on each start.

</details>

## See it

![The dashboard on a desktop screen and on two phones: the next order to start on a yellow tag, the new order form filled in from a sentence, and the list of open orders](docs/brand/screens.webp)

**Try this first:**

1. Under *New order*, type `4,000 valve bodies in 5 days`, then press Enter twice. The new order goes straight onto the yellow tag, because that much work takes ten days.
2. Press any number in the **Priority** column to see the reason behind it.
3. Sign in as `daniel@takt.demo` (same password, `takt-demo`) in a private window. Start an order in one window and watch the other.

**The design follows control-room practice:** the screen stays calm, so that strong colour can mean "look here". Only late orders, orders at risk and the next decision get one.

## How the ranking works

![Two orders on a calendar. The larger one is due later, but its nine days of work should have started four days ago, so it goes first.](docs/brand/ranking.webp)

**The order with the least slack goes first.** Slack is the days until an order is due, minus the days of work it needs. It is the rule that production planners already use, and it catches what sorting by due date misses:

| Order | Due in | Work | Slack | Priority |
|---|---:|---:|---:|---:|
| 3,600 nitrile glove formers | 5 days | 9 days | **−4 days** | **90** |
| 800 palm oil filter cartridges | 3 days | 2 days | 1 day | 77 |

The rule and the reasons for it are in [`orderPriority.ts`](backend/src/orders/orderPriority.ts).

## Where each requirement is met

| Brief | Where |
|---|---|
| **1. Frontend** | |
| Vue 3 single-page dashboard | [`frontend/src`](frontend/src) |
| List with order ID, product, quantity, status and due date | [`OrderTable.vue`](frontend/src/components/OrderTable.vue), [`OrderRow.vue`](frontend/src/components/OrderRow.vue) |
| Form with product, numeric quantity and date picker | [`NewOrderForm.vue`](frontend/src/components/NewOrderForm.vue) |
| Button to update the status | *Start*, *Pause* and *Complete* in [`OrderRow.vue`](frontend/src/components/OrderRow.vue) |
| Responsive and accessible | Phone, tablet and desktop layouts. Keyboard use and WCAG 2.2 AA rules are [tested in a real browser](e2e/dashboard.spec.ts). |
| Pinia | [`stores/orders.ts`](frontend/src/stores/orders.ts) |
| **2. Backend** | |
| `GET`, `POST` and `PATCH` endpoints | [`orderRoutes.ts`](backend/src/orders/orderRoutes.ts) |
| Validation | [`orderSchemas.ts`](backend/src/orders/orderSchemas.ts), repeated as [database constraints](backend/migrations/001_initial_schema.sql) |
| Database, schema and seed data | SQLite: [schema](backend/migrations/001_initial_schema.sql), [demo data](backend/src/database/demoData.ts) |
| Error handling | [`errorHandler.ts`](backend/src/http/errorHandler.ts): one shape for every error, with the right status code |
| **3. Testing** | [`backend/tests`](backend/tests), [`frontend/tests`](frontend/tests), [`e2e`](e2e), and the [strategy](#testing-strategy) |
| **4. Scalability** | [Measured with 100,000 orders](#scalability), and a [plan for services](#splitting-into-services) |
| **5. Documentation** | This file |
| **6. Optional** | |
| JWT sign-in | [`backend/src/auth`](backend/src/auth) |
| AI-style priority score | [`orderPriority.ts`](backend/src/orders/orderPriority.ts), and orders in plain words in [`orderText.ts`](backend/src/orders/orderText.ts) |
| Deployment | [One-click Render setup](render.yaml) and a [Docker image](Dockerfile) that CI builds and starts |

## Architecture

![Architecture. In the browser: components use Pinia stores, which use the API client. Its requests go to the API's routes, which call the order service. The service uses the repository, which uses SQLite, the order text reader, and the event bus. The bus feeds an event stream, and live updates in the browser listen to it and refresh the stores.](docs/brand/architecture.webp)

- **Routes** know HTTP, the **service** knows the business rules, and the **repository** knows SQL. None of them does another's job.
- `OrderRepository`, `EventBus` and `OrderTextReader` are small interfaces. [`application.ts`](backend/src/application.ts) is the only file that picks an implementation, so that is where one is swapped for another.
- [`shared/contracts.ts`](shared/contracts.ts) holds the types that both sides use. If the API changes shape, the dashboard stops compiling.
- The API decides what is valid, what may happen next to an order (`nextStatuses`) and what day it is at the plant. The dashboard follows its answers instead of keeping its own copy of the rules.

**When someone presses Start:** the service checks that the step is allowed. The repository then updates the order *only if it is still pending*, and records the event in the same transaction. The event goes to every open dashboard, and each one refreshes. If two managers press Start at the same moment, one succeeds and the other is told why not.

```
backend/
  migrations/     database schema
  src/orders/     rules, routes and storage for orders
  src/auth/       sign-in and sessions
  src/events/     live updates
  tests/          unit and API tests
frontend/
  src/components/ what you see
  src/stores/     Pinia state
  tests/          component and store tests
shared/           types used by both
e2e/              browser and accessibility tests
docs/             pictures and the film
```

## Technical choices

| Choice | Why | What would change it |
|---|---|---|
| **Vue 3, with Pinia and Vite** | Preferred in the brief. One Pinia store owns the list and every request for it, so a slow answer can never replace a newer one. Vite shows each edit at once. | Nothing planned |
| **SQLite, through Node's built-in module** | Nothing to install or compile, so `npm install` works on any machine. Real SQL, transactions and constraints. | A second API instance. Then PostgreSQL, behind the same interface. |
| **TypeScript, run directly by Node** | Types shared by both sides, and no build step for the API. | Nothing planned |
| **Express 5** | Recommended in the brief, and errors in async code reach one handler without extra work. | Nothing planned |
| **Server-sent events for live updates** | Updates only flow one way. The browser reconnects by itself and asks for what it missed. No library needed. | Two-way traffic, such as people editing together. Then WebSockets. |
| **JWT in an `HttpOnly` cookie** | Scripts on the page cannot read it, and any API instance can check it. Other clients can send it as a bearer token. | Company-wide sign-in. Then an identity provider. |
| **Zod** | Validation rules and their messages in one readable place. | Nothing planned |
| **Rules to read order text, not a language model** | Free, instant, offline and testable. It says what it could not find instead of guessing. | Longer messages or other languages. Then a model, behind the same `OrderTextReader` type. |
| **Vitest** | The same style as Jest, with one runner for both sides. | Nothing planned |
| **Plain CSS with custom properties** | One screen does not need a framework. | A second screen. Then a shared component library. |

The smaller libraries each do one job:

- **API:** `jose` signs tokens, `helmet` sets security headers, `express-rate-limit` slows down password guessing, and `chrono-node` reads dates such as "next Friday".
- **Dashboard:** the Sofia Sans fonts are npm packages, so the page loads nothing from other websites and also works on a plant network without internet access.
- **Quality:** Playwright runs the browser tests, and axe checks the accessibility rules in them. Vue Test Utils and jsdom test components without a browser, and Vitest's V8 plugin measures coverage. ESLint, with plugins for Vue and accessibility, and Prettier keep the code consistent. `concurrently` starts both development servers with one command.

## API

All endpoints except sign-in need a session.

| Endpoint | Does | Answers |
|---|---|---|
| `GET /api/orders` | Lists orders, most urgent first. Optional: `status`, `risk`, `search`, `sort`, `limit`, `cursor` | `200`, `400` |
| `POST /api/orders` | Creates an order from `productName`, `quantity` and `dueDate` | `201`, `400` |
| `PATCH /api/orders/:id` | Changes the `status` | `200`, `400`, `404`, `409` |
| `GET /api/orders/:id` | Returns one order | `200`, `404` |
| `GET /api/orders/summary` | Counts, and the next order to start | `200` |
| `POST /api/orders/draft` | Reads an order from `text` without saving it | `200`, `400` |
| `GET /api/events` | Streams changes as they happen | `200` |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session` | Signing in and out | `200`, `204`, `401`, `429` |

```bash
TOKEN=$(curl -s localhost:4100/api/auth/login -H 'content-type: application/json' \
  -d '{"email":"aisha@takt.demo","password":"takt-demo"}' | node -pe 'JSON.parse(fs.readFileSync(0)).token')

curl -s localhost:4100/api/orders -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"productName":"Hydraulic valve body","quantity":0,"dueDate":"2026-02-30"}'
```

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Quantity must be at least 1.",
    "fields": {
      "quantity": "Quantity must be at least 1.",
      "dueDate": "Enter a real date, such as 2026-12-31."
    },
    "requestId": "d1387004-50aa-4ff9-90a0-ad245a9d3e0c"
  }
}
```

## Scalability

![2.5 milliseconds to get the 50 most urgent of 100,000 orders. Sorting by a stored start-by day takes 0.05 ms, and scoring every order before sorting takes 20.9 ms.](docs/brand/speed.webp)

**Measured, not guessed.** `npm run bench` fills a database with 100,000 orders, 20,000 of them open, and sends real HTTP requests, including the session check. On a small cloud machine with two 2.1 GHz cores:

| Request | Median | 95% are faster than | 99% are faster than |
|---|---:|---:|---:|
| Open orders, most urgent first (first page) | **2.5 ms** | 4.1 ms | 6.5 ms |
| The same list, 10,000 orders further down | 3.3 ms | 5.2 ms | 11.1 ms |
| Overdue orders | 3.4 ms | 5.7 ms | 7.7 ms |
| Counts and the next order to start | 6.9 ms | 9.8 ms | 12.9 ms |
| Create an order | 1.6 ms | 3.9 ms | 7.5 ms |
| Start and pause an order (two requests) | 2.7 ms | 7.5 ms | 10.2 ms |
| Search by product name | 34.7 ms | 46.5 ms | 57.9 ms |

The same benchmark compares each design choice with the obvious alternative, as plain SQL:

| Choice | Time | Alternative | Time |
|---|---:|---|---:|
| Sort by the stored start-by day | **0.05&nbsp;ms** | Work out the priority of every open order, then sort | 20.9&nbsp;ms |
| Jump to order 10,000 with a cursor | **0.05&nbsp;ms** | Count past 10,000 orders with `OFFSET` | 0.31&nbsp;ms |

What makes it fast:

- **The ranking never goes stale.** A score that depends on today's date would normally be recalculated for every order, every night. The latest day an order can start never changes, and sorting by it gives exactly the same order. So that day is stored and indexed.
- **Pages continue from the last row seen** instead of counting past all earlier ones. This also means that no order is skipped or repeated when the list changes between two pages.
- **Every view reads straight from an index.** A [test](backend/tests/sqliteOrderRepository.test.ts) checks the query plans and fails if a change makes any view sort the whole table.
- **Changes that arrive together share one refresh** on each dashboard. A constant stream still refreshes a few times a second, never once per change.

What comes next, and when:

| When | Change | What is already in place |
|---|---|---|
| One API instance is not enough, or it must never be down | PostgreSQL, several instances behind a load balancer, and Redis to carry live updates between them and count sign-in attempts | Sessions need no shared state. Storage and events sit behind interfaces. |
| Hundreds of dashboards are open | Cache the summary for a second in Redis, and add read replicas | The summary is one endpoint |
| Search feels slow | A full-text index | Search is one condition in one file |
| Years of history pile up | Partition completed orders by month and archive old ones | Open orders already have their own indexes |

## Splitting into services

Order management is the natural first service. It has its own tables and rules, and the rest of the system only needs to hear about its events.

![The orders service is cut out with its own data, behind an API gateway. An outbox relay sends every change to a message broker, which feeds scheduling, inventory and notifications.](docs/brand/services.webp)

1. **Publish the events that already exist.** Each change is written to `order_events` in the same transaction as the order, so a small relay can send them to Kafka or NATS without ever losing one. This is the outbox pattern.
2. **Move live updates to a notifications service** that listens to the broker. The orders API can then scale on its own.
3. **Move priority to a scheduling service** once it needs real machine capacity instead of one average rate.
4. **Sign tokens with a private key**, so that every service can check them with the public one.

Two rules keep this reliable. Events may arrive twice, so each consumer remembers the last event id it handled. A process that spans services, such as completing an order, adding the stock and posting the cost, runs as a saga: a chain of local steps, each with a way to undo it.

## Testing strategy

**Test the rules in detail, the API for real, and the main journeys in a browser.**

| Level | What it covers | Why this way |
|---|---|---|
| **Unit** | Priority, risk, reading order text, the plant's calendar, settings | These are the rules a planner would argue about, so every edge is spelled out |
| **API** | Every endpoint over HTTP: creating, validation, paging, permissions, live updates, two managers at once | Runs on a real in-memory SQLite. A mocked database would hide mistakes in the SQL. |
| **Query plans** | Every view reads from an index | Protects the performance claim |
| **Component and store** | The list, the form, late answers, bursts of changes | Runs in milliseconds, and covers what is hard to trigger in a browser |
| **Browser** | The main journey, two people at once, a lost connection, keyboard only, a phone, and an accessibility scan of six screens | Proves that the parts work together |

There are **122 unit, API and component tests** and **7 browser tests**. No test depends on today's date: the clock is fixed. [CI](.github/workflows/ci.yml) runs the first group on Linux and Windows and the second on Linux. It also builds the Docker image and checks that it answers.

The first group covers **99% of the lines in the order logic**, 88% of the whole API and 57% of the dashboard. The browser tests cover the dashboard's main journeys, and are not part of these numbers. `npm run coverage` measures them.

**Not covered yet:** many users at once under sustained load, and browsers other than Chrome.

## Assumptions and limits

- **One role.** Everyone who signs in is a manufacturing manager. Tokens last eight hours: one shift.
- **Work can start, pause and finish.** Completed is final, because in a full ERP it triggers stock and accounting entries.
- **Order IDs start with MO**, for manufacturing order, because PO already means purchase order in an ERP.
- **Dates are calendar days at the plant** (Asia/Kuala_Lumpur by default), so an order becomes late at the same moment for everyone.
- **Every product is made at 400 units a day.** One average rate is enough to show the idea. Real rates per product would come from the MES.
- **An order in progress keeps its full-quantity score**, because partial output is not recorded.
- **Order text is read in English only**, and dates such as 5/1 are read day first.
- **Orders cannot be edited or deleted.** The brief does not ask for it, and an audit trail would come first.

## For non-technical readers

Handling a production order takes five routine steps: someone types it in, works out how urgent it is, keeps an eye on the date, tells everyone when something changes, and decides when to start. This dashboard takes over the first four. You describe an order the way you would say it, and the form fills itself in. The list ranks itself, so the most urgent order is always at the top, with the reason in plain words. Orders that are late, or can no longer finish on time, are flagged without anyone having to check. And when something changes, every open screen shows it at once. That is four steps out of five, or 80% of the routine in this workflow, and the step that remains is the one that needs a person's judgement. Repeating the same pattern for stock, purchasing and delivery is how SuDu AI can reach its goal of automating 80% of routine operations: one workflow at a time, with people still making the decisions that matter.

## AI Usage Log

I worked with one AI tool, **Claude (Opus 5.6)**. I gave the direction in the prompts below. It wrote the code, the tests, this documentation and the film, and ran the checks.

<details>
<summary>Prompt 1: build the project</summary>

**Exact prompt**, sent with the SuDu AI brief and a screenshot of this repository, which was empty at the time:

> upload all your project files to it. Add a README that explains what your project does and how to run it. You can also add a short demo video , now do it take your time please be strict with ceritiria and also be creative and make them love it and also be great and also be awsome i want the best wortk you can do and the video i want it 3d and also snimation explanantion and stylish

**Relevant output.** The complete output is the code in this repository. These are the decisions that shaped it:

- **Concept.** "Handling a production order takes five routine steps: enter it, rank it, watch the dates, tell the team, decide to start. The app automates four of the five, which is the 80% goal shown in one screen."
- **Stack.** Node's built-in SQLite and native TypeScript support, so that there is "no build step for the API and no native modules that can break a reviewer's install".
- **Priority.** The least-slack rule from production planning instead of an invented formula, and storing the latest start day so that the ranking can be indexed.
- **Reliability.** One `order_events` table that serves as audit trail, replay log for live updates, and outbox for a future message broker.
- **Interface.** The pale green that factories painted their machines, strong colour only where attention is needed, and one bold element: a job tag that says what to start next.
- **Safety.** *Start* and *Pause* share one button in a fixed place, so a double click can never complete an order by accident.

**How I used it.** As the implementation, after the corrections in the last part of this log.

</details>

<details>
<summary>Prompt 2: the brand and the film</summary>

**Prompt, summarised and translated from Arabic:** give the README its own brand, with diagrams, screenshots and visual explanations. Remake the film with paper that crumples and moves, map animation, transitions, phones, colour and music. Tell it as a problem and a solution, with the map and the flag of Malaysia, and with my photo, name and email.

**Relevant output.** The pictures in this file, and the film: a paper world drawn with Three.js, with a physics simulation for the crumpling, map borders from Natural Earth, stills of the running app, and a soundtrack composed in code from sampled instruments.

**How I used it.** As the presentation of the project. The one figure in the film that is not from this project, 2.4 million people in manufacturing, comes from the [Department of Statistics Malaysia](https://www.dosm.gov.my/portal-main/release-content/monthly-manufacturing-statistics-malaysia-july-2026).

</details>

<details>
<summary>What testing found, and what changed</summary>

| What testing found | What changed |
|---|---|
| "20 pump housings by Jan 30" was read as January **2030** | The reader now puts the day before the month, and a test covers it |
| With 100,000 orders, sorting by due date needed a temporary sort, and the summary took 29 ms | The indexes were reordered. The summary dropped to about 7 ms, and a test now guards the query plans. |
| The security policy blocked a font that the build had inlined | The build no longer inlines files |
| On a phone, the page was wider than the screen | The layout was fixed, and the phone view was added to the accessibility scan |
| Solid buttons in every row competed with the one decision that matters | Row buttons became quiet, so that only the next step stands out |
| A final code review found that a constant stream of changes could postpone the live refresh forever | The first change now starts the timer and later ones join it. A test covers it. |
| A browser test showed that the keyboard focus was sometimes lost when a row left the list | The hand-off now follows the row's own events instead of guessing the timing |
| On a fresh clone, `npm run dev` crashed because there was no `.env` file yet | The file is now optional, and CI starts the development servers on Linux and Windows |
| On a phone, the reason behind a priority was squeezed into a column two words wide | It now keeps its natural width and moves to the side that has room. A browser test measures it. |

</details>

---

<img src="docs/brand/closing.webp" alt="A yellow job tag: start this next, Khaled Waleed, Full Stack Engineer, Malaysia, khaled0wleed@gmail.com. The next decision is yours." width="100%">

**Khaled Waleed**, [khaled0wleed@gmail.com](mailto:khaled0wleed@gmail.com)
