# Mockdeck

Mockdeck is a small, dependency-free CLI for serving a local mock REST API from JSON files.

## Requirements

- Node.js 18 or newer

## Getting started

Clone the repository and start the bundled example API:

```sh
git clone https://github.com/RicoLViviers/mockdeck.git
cd mockdeck
npm install
npm start
```

By default, Mockdeck listens on `127.0.0.1:3000` and loads `examples/users.json`.
Try `http://127.0.0.1:3000/users`.

## CLI

```text
mockdeck [serve] [options]

Options:
  -h, --help           Show help
  -v, --version        Show the version
  -H, --host <host>    Host to bind (default: 127.0.0.1)
  -p, --port <port>    Port to bind (default: 3000)
  -d, --data <file>    JSON data file (repeatable)
      --cors           Enable permissive CORS
```

Examples:

```sh
npm start -- --help
npm start -- serve --host 0.0.0.0 --port 4000
npm start -- --data ./data/users.json --data ./data/posts.json --cors
```

The default data file is used when `--data` is omitted. Paths are resolved from the
current working directory. When multiple files define the same resource, their
records are combined; duplicate IDs are rejected at startup.

## JSON data format

Each file must contain an object of resource names and arrays of records. Resource
names may use letters, numbers, `_`, and `-`. Every record must be a JSON object
with a unique string or number `id` within its resource.

```json
{
  "users": [
    { "id": 1, "name": "Rico", "role": "admin" },
    { "id": 2, "name": "Alice", "role": "user" }
  ],
  "posts": [
    { "id": "welcome", "title": "Welcome" }
  ]
}
```

If a new record omits its ID, Mockdeck generates the next integer when the
resource's existing IDs are safe integers and the next value is also safe;
otherwise it generates a UUID.

## REST API

Each resource is available at `/<resource>`:

| Request | Behavior | Success |
| --- | --- | --- |
| `GET /users` | List records; query parameters filter exact string values (for example `?role=admin`) | `200` |
| `GET /users/:id` | Retrieve a record | `200` |
| `POST /users` | Create a record from a JSON object | `201` |
| `PUT /users/:id` | Replace a record (its ID is preserved) | `200` |
| `PATCH /users/:id` | Update fields on a record | `200` |
| `DELETE /users/:id` | Delete a record | `204` |

Changes are held in memory and are discarded when the server stops; source JSON
files are never modified. Unknown routes/records return `404`, invalid JSON or
changed IDs return `400`, duplicate IDs return `409`, oversized bodies return
`413`, and unsupported methods return `405`.

CORS is disabled by default. `--cors` enables wildcard (`*`) origin access and
JSON request headers for local development; do not expose this setting as an
access-control policy for a production service.

## Development

```sh
npm test
npm run check
```

Tests use Node's built-in test runner and need no third-party packages.

## License

MIT. See [LICENSE](LICENSE).
