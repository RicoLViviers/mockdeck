const packageInfo = require("../package.json");
const { startServer } = require("./server");

const VALUE_FLAGS = new Map([
    ["--host", "host"],
    ["-H", "host"],
    ["--port", "port"],
    ["-p", "port"],
    ["--data", "data"],
    ["-d", "data"]
]);

const USAGE = `Mockdeck ${packageInfo.version}

Usage:
  mockdeck [serve] [options]

Options:
  -h, --help           Show this help
  -v, --version        Show the version
  -H, --host <host>    Host to bind (default: 127.0.0.1)
  -p, --port <port>    Port to bind (default: 3000)
  -d, --data <file>    JSON data file (repeatable; default: bundled example)
      --cors           Enable permissive CORS

Data files must contain an object whose keys are resource names and whose
values are arrays of records. Each record must have a unique string or number id.
`;

function parseArgs(args) {
    const options = { host: "127.0.0.1", port: 3000, dataFiles: [], cors: false };
    let commandSeen = false;

    for (let index = 0; index < args.length; index += 1) {
        const argument = args[index];
        if (argument === "serve" && !commandSeen) {
            commandSeen = true;
            continue;
        }
        if (argument === "--help" || argument === "-h") {
            return { help: true };
        }
        if (argument === "--version" || argument === "-v") {
            return { version: true };
        }
        if (argument === "--cors") {
            options.cors = true;
            continue;
        }

        const option = VALUE_FLAGS.get(argument);
        if (!option) {
            throw new Error(`Unknown option or command "${argument}". Use --help for usage.`);
        }
        const value = args[index + 1];
        if (!value || value.startsWith("-")) {
            throw new Error(`Option "${argument}" requires a value.`);
        }
        index += 1;

        if (option === "port") {
            const port = Number(value);
            if (!Number.isInteger(port) || port < 1 || port > 65535) {
                throw new Error(`Invalid port "${value}": expected a number from 1 to 65535.`);
            }
            options.port = port;
        } else if (option === "host") {
            options.host = value;
        } else {
            options.dataFiles.push(value);
        }
    }

    if (options.dataFiles.length === 0) {
        delete options.dataFiles;
    }
    return options;
}

async function main(args = process.argv.slice(2), io = console) {
    try {
        const options = parseArgs(args);
        if (options.help) {
            io.log(USAGE);
            return null;
        }
        if (options.version) {
            io.log(packageInfo.version);
            return null;
        }

        const server = await startServer(options);
        const address = server.address();
        const displayHost = options.host.includes(":") ? `[${options.host}]` : options.host;
        io.log(`Mockdeck running at http://${displayHost}:${address.port}`);
        return server;
    } catch (error) {
        io.error(`Mockdeck failed to start: ${error.message}`);
        process.exitCode = 1;
        return null;
    }
}

module.exports = { USAGE, main, parseArgs };
