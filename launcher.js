const { spawn } = require("node:child_process");

let tunnel = null;
let shuttingDown = false;
let hostUrl = null;
let tunnelReady = false;
let browserOpened = false;
const server = spawn("node", ["server/index.js"], {
    cwd: __dirname,
    stdio: ["inherit", "inherit", "inherit", "ipc"]
});
server.on("message", message => {
    if (message.type === "serverReady") {
        hostUrl = message.hostUrl;
        openHost();
    }
});

function openHost() {
    if (!hostUrl || !tunnelReady ||
        browserOpened || shuttingDown) return;

    browserOpened = true;

    spawn("open", [hostUrl]).on("error", error => {
        console.error("Browser launch failed:", error.message);
    });
}
async function verifyTunnel(publicUrl) {
    try {
        const response = await fetch(`${publicUrl}/health`, {
            headers: {
                "ngrok-skip-browser-warning": "true"
            },
            signal: AbortSignal.timeout(3000)
        });

        if (!response.ok) return false;

        const data = await response.json();

        return data.application === "codenames" &&
            data.status === "ok";

    } catch {
        return false;
    }
}
function startTunnel(provider, command, args, detectUrl) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            stdio: ["ignore", "pipe", "pipe"]
        });

        tunnel = child;

        let status = "starting";
        let output = "";
        let verifying = false;

        const timeout = setTimeout(() => {
            fail("Startup timed out");
        }, 30000);

        function fail(message) {
            if (status !== "starting") return;

            status = "failed";
            clearTimeout(timeout);
            child.kill();

            reject(new Error(`${provider}: ${message}`));
        }

        async function checkConnectivity(url) {
            console.log(`Verifying ${provider} connectivity...`);

            while (status === "starting" && !shuttingDown) {
                const reachable = await verifyTunnel(url);

                if (status !== "starting" || shuttingDown) return;

                if (reachable) {
                    status = "ready";
                    clearTimeout(timeout);

                    console.log(`${provider} connectivity verified.`);
                    resolve(url);
                    return;
                }

                await new Promise(resolve =>
                    setTimeout(resolve, 1000)
                );
            }
        }

        function handleOutput(data) {
            const text = data.toString();
            console.log(text);

            if (status !== "starting" || verifying) return;

            output += text;

            const url = detectUrl(output);

            if (url) {
                verifying = true;
                checkConnectivity(url);
            }
        }

        child.stdout.on("data", handleOutput);
        child.stderr.on("data", handleOutput);

        child.on("error", error => {
            if (status === "ready") {
                console.error(error.message);
                shutdown();
            } else {
                fail(error.message);
            }
        });

        child.on("exit", code => {
            if (status === "starting") {
                fail(`Process exited with code ${code}`);
            } else if (status === "ready" &&
                tunnel === child &&
                !shuttingDown) {
                console.error(`${provider} stopped.`);
                shutdown();
            }
        });
    });
}

function startCloudflare() {
    return startTunnel(
        "Cloudflare",
        "cloudflared",
        ["tunnel", "--url", "http://127.0.0.1:3000"],
        output => output.match(
            /https:\/\/[a-z0-9-]+\.trycloudflare\.com/
        )?.[0]
    );
}

function startNgrok() {
    return startTunnel(
        "ngrok",
        "ngrok",
        [
            "http",
            "3000",
            "--log=stdout",
            "--log-format=json"
        ],
        output => output.match(
            /https:\/\/[a-z0-9.-]+\.ngrok(?:-free)?\.(?:app|dev|io)/
        )?.[0]
    );
}

async function launch() {
    let publicUrl;

    try {
        console.log("Starting Cloudflare...");
        publicUrl = await startCloudflare();

    } catch (error) {
        if (shuttingDown) return;

        console.warn(error.message);
        console.log("Falling back to ngrok...");

        try {
            publicUrl = await startNgrok();
        } catch (error) {
            console.error(error.message);
            console.error("Both tunnel providers failed.");
            shutdown();
            return;
        }
    }

    console.log("\n==============================");
    console.log("Public URL:", publicUrl);
    server.send({
        type: "tunnelReady",
        publicUrl
    });
    tunnelReady = true;
    openHost();
    console.log("==============================\n");
}

function shutdown() {
    if (shuttingDown) return;

    shuttingDown = true;

    console.log("\nShutting down...");

    tunnel?.kill();
    server.kill();
}

server.on("error", shutdown);
server.on("exit", shutdown);

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

launch();