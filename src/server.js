const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { DataStore, isRecord } = require("./data-store");
const { createRequestHandler } = require("./routes");

const DEFAULT_DATA_FILE = path.join(__dirname, "..", "examples", "users.json");

function loadDataFiles(dataFiles = [DEFAULT_DATA_FILE]) {
    if (!Array.isArray(dataFiles) || dataFiles.length === 0) {
        throw new Error("At least one JSON data file is required.");
    }

    const resources = Object.create(null);
    for (const file of dataFiles) {
        const resolvedPath = path.resolve(file);
        let contents;
        try {
            contents = fs.readFileSync(resolvedPath, "utf8");
        } catch (error) {
            throw new Error(`Could not read data file "${resolvedPath}": ${error.message}`);
        }

        let parsed;
        try {
            parsed = JSON.parse(contents);
        } catch (error) {
            throw new Error(`Invalid JSON in "${resolvedPath}": ${error.message}`);
        }
        if (!isRecord(parsed)) {
            throw new Error(`Invalid data file "${resolvedPath}": expected an object of resource arrays.`);
        }

        for (const [name, records] of Object.entries(parsed)) {
            if (!Array.isArray(records)) {
                throw new Error(`Invalid data file "${resolvedPath}": resource "${name}" must be an array.`);
            }
            resources[name] = [...(resources[name] || []), ...records];
        }
    }

    return new DataStore(resources);
}

function createServer(options = {}) {
    const store = options.store || loadDataFiles(options.dataFiles);
    return http.createServer(createRequestHandler(store, { cors: options.cors }));
}

function startServer(options = {}) {
    const host = options.host || "127.0.0.1";
    const port = options.port === undefined ? 3000 : options.port;
    const server = createServer(options);

    return new Promise((resolve, reject) => {
        const onError = (error) => {
            server.removeListener("listening", onListening);
            reject(error);
        };
        const onListening = () => {
            server.removeListener("error", onError);
            resolve(server);
        };

        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(port, host);
    });
}

module.exports = { createServer, loadDataFiles, startServer };
