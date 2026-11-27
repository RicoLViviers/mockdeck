const assert = require("node:assert/strict");
const { test } = require("node:test");
const { parseArgs } = require("../src/cli");

test("parses server options and repeatable data files", () => {
    assert.deepEqual(parseArgs([
        "serve",
        "--host", "0.0.0.0",
        "--port", "8080",
        "--data", "users.json",
        "-d", "posts.json",
        "--cors"
    ]), {
        host: "0.0.0.0",
        port: 8080,
        dataFiles: ["users.json", "posts.json"],
        cors: true
    });
});

test("supports help and version flags", () => {
    assert.deepEqual(parseArgs(["--help"]), { help: true });
    assert.deepEqual(parseArgs(["-v"]), { version: true });
});

test("rejects unknown arguments, missing values, and invalid ports", () => {
    assert.throws(() => parseArgs(["launch"]), /Unknown option or command/);
    assert.throws(() => parseArgs(["--host"]), /requires a value/);
    assert.throws(() => parseArgs(["--port", "65536"]), /Invalid port/);
    assert.throws(() => parseArgs(["--port", "not-a-number"]), /Invalid port/);
});
