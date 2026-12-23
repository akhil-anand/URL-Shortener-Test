# How the URL shortener works

This Node.js and Express API turns a long web address into a short link, redirects visitors to the original address, and reports how often each link was used. SQLite stores both the links and their daily click counts.

For example, create a link with the code `guide` and the destination `https://example.com/docs/getting-started`. With the default settings, you can share `http://127.0.0.1:3000/r/guide` locally. When someone opens it, the API counts the request and tells the browser where to go. The browser then fetches the destination directly.

## Request flow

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

Invalid input stops the request before the database operation. The [error middleware](src/common/middleware/error.middleware.js) returns a JSON error with the appropriate HTTP status. Invalid JSON or validation failures return `400`, oversized JSON bodies return `413`, and unknown routes return `404`. For server errors, the API logs the details and returns a generic message.

## How redirects work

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

## Follow one link through the API

1. **Create it.** Send `POST /urls` with `Content-Type: application/json` and this body.

   ```json
   {
     "url": "https://example.com/docs/getting-started",
     "code": "guide"
   }
   ```

   The API returns `201 Created` with `code`, `url`, `createdAt`, and `shortUrl`. The `Location` header also contains the short URL. Omit `code` to generate an eight-character code.

2. **Open it.** Each successful `GET /r/guide` increments the counter and returns a `302` with the destination in the `Location` header and `Cache-Control: no-store`. A `HEAD` request returns the redirect without recording a click.

3. **Check usage.** Send `GET /urls/guide/analytics`. After two GET redirects on the same UTC day, an example response is

   ```json
   {
     "code": "guide",
     "url": "https://example.com/docs/getting-started",
     "createdAt": "2026-12-23T08:00:00.000Z",
     "totalClicks": 2,
     "lastClickedAt": "2026-12-23T09:15:00.000Z",
     "daily": [{ "day": "2026-12-23", "clicks": 2 }]
   }
   ```

Clicks measure GET redirects. Repeated visits from one person each count, and the API cannot tell whether the destination loaded. Before the first click, `totalClicks` is zero, `lastClickedAt` is null, and `daily` is empty.

## Where the work happens

Run `npm start` with Node.js 24 or later after installing dependencies. [server.js](src/server.js) reads the [environment settings](src/config/environment.js) and starts listening after [app.js](src/app.js) opens SQLite and builds the [URL module](src/modules/url/url.module.js). The module creates missing tables and connects the following layers.

| Layer | Responsibility |
| --- | --- |
| [Routes](src/modules/url/url.routes.js) | Match the HTTP method and path to a handler. |
| [Middleware](src/modules/url/url.middleware.js) and [validators](src/modules/url/url.validator.js) | Check input, normalize the URL, and pass validated values through `res.locals`. |
| [Controller](src/modules/url/url.controller.js) | Call the service and build JSON responses or redirects. |
| [Service](src/modules/url/url.service.js) | Generate codes, handle collisions, decide when to record clicks, and calculate analytics. |
| [Repository](src/modules/url/url.repository.js) | Run prepared SQLite statements to save links, look up codes, update counters, and read history. |

The [schema](src/modules/url/url.schema.js) gives every link in `urls` a unique, case-sensitive code. Each row in `daily_clicks` belongs to one link and one UTC date. The first click creates a row with a count of one. Later clicks that day increment the same row and update its latest timestamp. The service sums these rows when analytics are requested.

### Input rules

- The JSON body is limited to 16 KB and accepts only `url` and optional `code`.
- The destination must be an absolute HTTP or HTTPS URL without embedded credentials, whitespace, backslashes, or control characters. Both the submitted and normalized URL must fit within 2,048 characters.
- Codes accept 3–32 ASCII letters, digits, underscores, or hyphens. `guide` and `Guide` are distinct.

### Local defaults and diagnostics

The server listens on `HOST=127.0.0.1` and `PORT=3000`. `DB_PATH` defaults to `urls.sqlite`. The API builds shared links from `BASE_URL`, which defaults to the loopback HTTP address and configured port. For public links, set it to the public HTTP or HTTPS origin without a path.

| Endpoint | Purpose |
| --- | --- |
| [GET /health](http://127.0.0.1:3000/health) | Query the links table and return `{"status":"ok"}` if the query succeeds. |
| [GET /docs/](http://127.0.0.1:3000/docs/) | Explore and try the API in Swagger UI. |
| [GET /openapi.json](http://127.0.0.1:3000/openapi.json) | Read the machine-readable API specification. |
