#!/usr/bin/env node

const { main } = require("../src/cli");

main().then((server) => {
    if (!server) return;

    let stopping = false;
    const shutdown = () => {
        if (stopping) return;
        stopping = true;
        server.close((error) => {
            if (error) {
                console.error(`Mockdeck failed to stop cleanly: ${error.message}`);
                process.exitCode = 1;
            }
        });
    };

    server.on("error", (error) => {
        console.error(`Mockdeck server error: ${error.message}`);
        process.exitCode = 1;
        shutdown();
    });
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
});
