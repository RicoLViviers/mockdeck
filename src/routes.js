const { isRecord } = require("./data-store");

const MAX_BODY_BYTES = 1024 * 1024;
const METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";

function sendJson(res, status, value, headers = {}) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        ...headers
    });
    res.end(JSON.stringify(value));
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;

        req.on("data", (chunk) => {
            size += chunk.length;
            if (size > MAX_BODY_BYTES) {
                reject(Object.assign(new Error("Request body exceeds 1 MiB."), { status: 413 }));
                return;
            }
            chunks.push(chunk);
        });
        req.on("end", () => {
            if (size === 0) {
                reject(Object.assign(new Error("Request body must be a JSON object."), { status: 400 }));
                return;
            }
            try {
                const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
                if (!isRecord(body)) {
                    reject(Object.assign(new Error("Request body must be a JSON object."), { status: 400 }));
                    return;
                }
                resolve(body);
            } catch {
                reject(Object.assign(new Error("Request body contains invalid JSON."), { status: 400 }));
            }
        });
        req.on("error", reject);
    });
}

function decodePath(pathname) {
    try {
        return pathname.split("/").map((part) => decodeURIComponent(part));
    } catch {
        return null;
    }
}

function createRequestHandler(store, { cors = false } = {}) {
    return async (req, res) => {
        if (cors) {
            res.setHeader("Access-Control-Allow-Origin", "*");
            res.setHeader("Access-Control-Allow-Methods", METHODS);
            res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        }

        if (req.method === "OPTIONS" && cors) {
            res.writeHead(204);
            res.end();
            return;
        }

        let url;
        try {
            url = new URL(req.url, "http://localhost");
        } catch {
            sendJson(res, 400, { error: "Invalid request URL." });
            return;
        }

        const parts = decodePath(url.pathname);
        if (!parts) {
            sendJson(res, 400, { error: "Invalid URL path encoding." });
            return;
        }

        const [, resource, id, ...extra] = parts;
        if (!resource || extra.length || !store.hasResource(resource)) {
            sendJson(res, 404, { error: "Route not found." });
            return;
        }

        const isItem = id !== undefined && id !== "";
        const allow = isItem ? "GET, PUT, PATCH, DELETE, OPTIONS" : "GET, POST, OPTIONS";
        const method = req.method;
        const filters = [...url.searchParams.entries()];

        if (method === "OPTIONS") {
            res.writeHead(204, { Allow: allow });
            res.end();
            return;
        }

        if (!isItem && method === "GET") {
            sendJson(res, 200, store.list(resource, filters));
            return;
        }

        if (isItem && method === "GET") {
            const record = store.get(resource, id);
            if (!record) {
                sendJson(res, 404, { error: "Record not found." });
                return;
            }
            sendJson(res, 200, record);
            return;
        }

        if (!isItem && method === "POST") {
            let body;
            try {
                body = await readJsonBody(req);
            } catch (error) {
                sendJson(res, error.status || 400, { error: error.message });
                return;
            }

            const record = store.create(resource, body);
            if (!record) {
                sendJson(res, 409, { error: "A record with that id already exists." });
                return;
            }
            sendJson(res, 201, record, { Location: `/${resource}/${encodeURIComponent(record.id)}` });
            return;
        }

        if (isItem && ["PUT", "PATCH"].includes(method)) {
            let body;
            try {
                body = await readJsonBody(req);
            } catch (error) {
                sendJson(res, error.status || 400, { error: error.message });
                return;
            }

            const existing = store.get(resource, id);
            if (!existing) {
                sendJson(res, 404, { error: "Record not found." });
                return;
            }
            if (body.id !== undefined && String(body.id) !== String(existing.id)) {
                sendJson(res, 400, { error: "The record id cannot be changed." });
                return;
            }
            const record = method === "PUT"
                ? store.replace(resource, id, body)
                : store.update(resource, id, body);
            sendJson(res, 200, record);
            return;
        }

        if (isItem && method === "DELETE") {
            if (!store.remove(resource, id)) {
                sendJson(res, 404, { error: "Record not found." });
                return;
            }
            res.writeHead(204);
            res.end();
            return;
        }

        sendJson(res, 405, { error: "Method not allowed." }, { Allow: allow });
    };
}

module.exports = { createRequestHandler };
