const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { DataStore } = require("../src/data-store");
const { createServer, loadDataFiles } = require("../src/server");

let server;
let baseUrl;

before(async () => {
    server = createServer({
        store: new DataStore({
            users: [
                { id: 1, name: "Rico", role: "admin" },
                { id: 2, name: "Alice", role: "user" }
            ]
        }),
        cors: true
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    });
});

async function request(path, options) {
    const response = await fetch(`${baseUrl}${path}`, options);
    const body = response.status === 204 ? undefined : await response.json();
    return { response, body };
}

test("lists resources, filters records, and retrieves an item", async () => {
    const filtered = await request("/users?role=user");
    assert.equal(filtered.response.status, 200);
    assert.deepEqual(filtered.body, [{ id: 2, name: "Alice", role: "user" }]);

    const unmatched = await request("/users?missing=undefined");
    assert.deepEqual(unmatched.body, []);

    const item = await request("/users/1");
    assert.equal(item.response.status, 200);
    assert.deepEqual(item.body, { id: 1, name: "Rico", role: "admin" });
});

test("creates, replaces, patches, and deletes records", async () => {
    const created = await request("/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Sam", role: "user" })
    });
    assert.equal(created.response.status, 201);
    assert.deepEqual(created.body, { id: 3, name: "Sam", role: "user" });
    assert.equal(created.response.headers.get("location"), "/users/3");

    const replaced = await request("/users/1", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Changed" })
    });
    assert.equal(replaced.response.status, 200);
    assert.deepEqual(replaced.body, { name: "Changed", id: 1 });

    const patched = await request("/users/1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "editor" })
    });
    assert.equal(patched.body.role, "editor");
    assert.equal(patched.body.name, "Changed");

    const removed = await request("/users/1", { method: "DELETE" });
    assert.equal(removed.response.status, 204);
    const missing = await request("/users/1");
    assert.equal(missing.response.status, 404);
});

test("returns useful errors for unknown routes, methods, and invalid input", async () => {
    assert.equal((await request("/unknown")).response.status, 404);
    assert.equal((await request("/users/1", { method: "POST" })).response.status, 405);

    const invalidJson = await request("/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{"
    });
    assert.equal(invalidJson.response.status, 400);

    const duplicate = await request("/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: 2, name: "Duplicate" })
    });
    assert.equal(duplicate.response.status, 409);

    const changedId = await request("/users/2", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: 3 })
    });
    assert.equal(changedId.response.status, 400);
});

test("supports CORS preflight", async () => {
    const result = await request("/users", { method: "OPTIONS" });
    assert.equal(result.response.status, 204);
    assert.equal(result.response.headers.get("access-control-allow-origin"), "*");
});

test("loads the bundled example data", () => {
    const store = loadDataFiles();
    assert.deepEqual(store.list("users", []), [
        { id: 1, name: "Rico", email: "rico@example.com" },
        { id: 2, name: "Alice", email: "alice@example.com" }
    ]);
});

test("rejects data records without IDs and duplicate IDs", () => {
    assert.throws(
        () => new DataStore({ users: [{ name: "Missing ID" }] }),
        /must have a string or number id/
    );
    assert.throws(
        () => new DataStore({ users: [{ id: 1 }, { id: "1" }] }),
        /duplicate id/
    );
});

test("generates safe numeric IDs when possible and UUIDs otherwise", () => {
    const empty = new DataStore({ items: [] });
    assert.equal(empty.create("items", { name: "First" }).id, 1);

    const negative = new DataStore({ items: [{ id: -1 }] });
    assert.equal(negative.create("items", { name: "Next" }).id, 0);

    const atLimit = new DataStore({ items: [{ id: Number.MAX_SAFE_INTEGER }] });
    assert.match(atLimit.create("items", { name: "Beyond limit" }).id, /^[0-9a-f-]{36}$/i);
});
