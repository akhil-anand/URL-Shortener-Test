# URL Shortener API

Turn an HTTP or HTTPS destination into a short link, follow it through a temporary redirect, and see daily click counts. Built with Node.js 24, Express 5 and SQLite. The service runs locally and has no authentication. Anyone with access can create links or read analytics for known codes.

## Run the API

Use PowerShell from the repository root with Node.js 24 or newer.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd start
```

Use `npm.cmd run dev` for automatic restarts. On macOS or Linux use `npm` in place of `npm.cmd`.

## Quality checks

In a Git checkout, `npm ci` installs Husky hooks. Commits run `npm run lint` across the project. Pushes run `npm run coverage`, which runs the tests and requires at least 90% coverage each for lines, branches and functions in loaded source files under `src/`.

CI runs both checks and `npm run audit:deps` before building the image. The audit checks runtime and development dependencies against the npm registry and fails on high or critical vulnerabilities. Run it locally with registry access.

Alternatively, start Docker and run `docker compose up --build --wait`. Stop it with `docker compose down`. Choose one setup at a time on the default port.

Open [Swagger UI](http://127.0.0.1:3000/docs/) or the [OpenAPI JSON](http://127.0.0.1:3000/openapi.json).

## Create a link and count a click

In a second PowerShell window, run these commands. The curl command prints the redirect headers without following the destination.

```powershell
$base = 'http://127.0.0.1:3000'
$body = @{ url = 'https://example.org/guide?chapter=1' } | ConvertTo-Json
$link = Invoke-RestMethod "$base/urls" -Method Post -ContentType application/json -Body $body
$link.shortUrl
curl.exe -sS -D - -o NUL $link.shortUrl
Invoke-RestMethod "$base/urls/$($link.code)/analytics" | ConvertTo-Json -Depth 4
```

To choose an alias, send a JSON body like this to `POST /urls`.

```json
{
  "url": "https://example.org/guide?chapter=1",
  "code": "guide"
}
```

Open [the example short link](http://127.0.0.1:3000/r/guide) after creating it. A browser follows the redirect automatically. Swagger UI may report a cross-origin error when it follows an external destination.

## HTTP API

| Request | Result |
| --- | --- |
| `POST /urls` | 201 with code, normalized URL, creation time and short URL. The Location header contains the short URL. |
| `GET /r/{code}` | 302 with the destination in Location. Records one click and sets Cache-Control to no-store. |
| `HEAD /r/{code}` | 302 with the same destination, without incrementing the count. |
| `GET /urls/{code}/analytics` | 200 with link details, total clicks, last click time and active days in reverse date order. |
| `GET /health` | 200 when the database table is readable. |

Destinations must be absolute HTTP(S) URLs of at most 2,048 characters, without embedded credentials or raw spaces. The server returns the destination to the client without fetching it. Custom codes are case-sensitive and accept 3 to 32 ASCII letters, digits, underscores or hyphens. Omit the code to generate eight random characters.

Malformed requests return 400. Unknown codes return 404. Reusing an alias returns 409 with `{"error":"Code already in use"}`. Generated codes are retried on collision.

### Analytics example

```json
{
  "code": "guide",
  "url": "https://example.org/guide?chapter=1",
  "createdAt": "2026-12-21T08:00:00.000Z",
  "totalClicks": 3,
  "lastClickedAt": "2026-12-22T09:30:00.000Z",
  "daily": [
    { "day": "2026-12-22", "clicks": 2 },
    { "day": "2026-12-21", "clicks": 1 }
  ]
}
```

Counts measure GET redirects, including repeat visits and automated previews. They cannot confirm a destination loaded or identify unique visitors. Before the first click, the count is zero, the last click is null and the daily list is empty. All dates use UTC.

## Backend flow

Edit the diagrams in [BACKEND_FLOW.md](BACKEND_FLOW.md) and run `npm run docs:generate` to refresh this section.

<!-- BACKEND_FLOW:START -->

### Request flow

```mermaid
flowchart TD
    A[Client request] --> B{Express route}
    B -->|POST /urls| C[Validate URL and optional code]
    C --> D[Use supplied code or generate one]
    D --> E[(Insert link into urls)]
    E -->|Success| F[201 Created with shortUrl]
    E -->|Duplicate custom code| G[409 Conflict]
    E -->|Generated code collision| H{Fewer than 5 attempts?}
    H -->|Yes| D
    H -->|No| I[503 Service Unavailable]

    B -->|GET or HEAD /r/:code| J[Validate code and look up link]
    B -->|GET /urls/:code/analytics| J
    J -->|Missing| K[404 Link not found]
    J -->|Found| L{Request type}
    L -->|GET redirect| M[(Increment daily_clicks for today in UTC)]
    M --> N[302 Redirect to destination]
    L -->|HEAD redirect| N
    L -->|Analytics| O[(Read daily_clicks newest first)]
    O --> P[200 Return total, last click and daily counts]
```

### How redirects work

```mermaid
sequenceDiagram
    participant Client
    participant API as Express router and controller
    participant Service as URL service
    participant DB as SQLite via repository
    Client->>API: GET /r/guide
    API->>Service: Resolve validated code
    Service->>DB: Find link using unique code index
    alt Link exists
        DB-->>Service: Link ID and destination
        Service->>DB: Insert or increment today's counter
        Service-->>API: Destination
        API-->>Client: 302 Location
    else Unknown code
        Service-->>API: AppError
        API-->>Client: 404 JSON
    end
```

<!-- BACKEND_FLOW:END -->

The [schema](src/modules/url/url.schema.js) uses two indexed access paths.

- The unique constraint on `urls.code` creates a SQLite index and prevents duplicate aliases even if two requests race.
- The primary key on `daily_clicks(url_id, day)` groups days by link. A single SQL upsert increments the day's count. Analytics reads only that link's active days and sums them. The database stores no visitor IPs or user agents.

## Project layout

| Path | Responsibility |
| --- | --- |
| [src/server.js](src/server.js) and [src/app.js](src/app.js) | Start Express, connect SQLite and register modules, docs and error handlers |
| [src/modules/url](src/modules/url/) | Feature files named `url.<role>.js` |
| [src/common](src/common/) | Shared AppError, error middleware and checks |
| [src/config](src/config/) | Environment parsing and database connection |
| [src/docs/swagger.js](src/docs/swagger.js) | OpenAPI definitions |
| [tests](tests/) | Configuration, HTTP, validation, UTC aggregation and query plan tests |

The [module](src/modules/url/url.module.js) connects the dependencies. Routes select middleware and controllers. Validators check input, controllers translate HTTP requests and responses, the service generates codes and calculates analytics, and the repository owns SQL. The interface file documents data shapes with JSDoc.

## Configuration and storage

Copy [.env.example](.env.example) to `.env` to override native defaults.

| Variable | Default | Purpose |
| --- | --- | --- |
| HOST | 127.0.0.1 | Native listener address |
| PORT | 3000 | Native port or Compose host port |
| BASE_URL | http://127.0.0.1 followed by the selected port | Origin used to build shareable links. Set this explicitly when using another hostname. |
| DB_PATH | urls.sqlite | Native SQLite file |

Compose publishes only on loopback and stores its separate database at `/data/urls.sqlite` in the named `url-data` volume. Removing the volume removes its links. Tests use in-memory databases.

Before making the service public, add access controls for creation and analytics, rate limits and a process for disabling abusive links. Avoid shortening URLs containing secrets because the original URL is visible in analytics.

## GitHub Actions

```mermaid
flowchart TD
    A[Push or pull request to main] --> B[Run Node tests]
    B --> C[Build Docker image]
    C --> D[Check API health]
    D --> E{Push to main?}
    E -->|Yes| F[Publish image to GHCR]
    E -->|No| G[Finish checks]
```

[CI](.github/workflows/ci.yml) runs on every push and on pull requests targeting main. The [Docker workflow](.github/workflows/docker-publish.yml) checks the container and publishes only on successful pushes to main. The built-in GitHub token needs package write access. The image is tagged with the commit SHA and `latest`. Hosting is separate from image publication.
