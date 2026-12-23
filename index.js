// OpenCode Discord Rich Presence plugin - V2 port of phoenixak/opencode-discord-rpc (MIT)

import { Plugin } from "@opencode/plugin";
import { DiscordRPCClient } from "./discord.js";
import { getConfig } from "./config.js";

function formatModelName(modelId) {
  if (!modelId) return "OpenCode";

  // Remove date suffixes (e.g., "-20250514", "-2024-08-06")
  let name = String(modelId).replace(/-\d{4}-\d{2}-\d{2}$/, "");
  name = name.replace(/-\d{8}$/, "");

  return name;
}

export default Plugin.define({
  id: "opencode-discord-rpc",
  async setup(ctx) {
    const config = getConfig();
    if (!config.enabled) {
      console.log("[discord-rpc] Plugin disabled via configuration");
      return;
    }

    const log = (message, level = "info") => {
      const line = `[discord-rpc] ${message}`;
      if (level === "error") console.error(line);
      else if (level === "warn") console.warn(line);
      else console.log(line);
    };

    const rpcClient = new DiscordRPCClient(log);
    let currentModelName = null;
    let currentStatus = "idle";

    const updatePresence = async () => {
      await rpcClient.updatePresence({
        status: currentStatus,
        modelName: currentModelName || undefined,
      });
    };

    const setStatus = async (status) => {
      if (currentStatus === status) return;
      currentStatus = status;
      await updatePresence();
    };

    const setModel = async (modelID) => {
      if (!modelID) return;
      const newModel = formatModelName(modelID);
      if (newModel === currentModelName) return;
      currentModelName = newModel;
      log(`Model detected: ${currentModelName}`, "debug");
      await updatePresence();
    };

    // Start the session timer immediately and connect in the background.
    // Presence is queued and restored when Discord becomes available.
    rpcClient.startSession();
    currentStatus = "idle";
    await updatePresence();
    log("Initializing Discord Rich Presence...", "info");
    void rpcClient.connect();

    const controller = new AbortController();
    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({
          signal: controller.signal,
          types: [
            "session.created",
            "session.deleted",
            "session.idle",
            "session.execution.started",
            "session.execution.succeeded",
            "session.execution.failed",
            "session.execution.interrupted",
            "session.step.started",
            "session.model.selected",
            "session.tool.called",
            "session.text.started",
            "session.reasoning.started",
          ],
        })) {
          switch (event.type) {
            case "session.created": {
              rpcClient.startSession();
              await setStatus("coding");
              break;
            }
            case "session.model.selected": {
              await setModel(event.data.model?.id);
              break;
            }
            case "session.step.started": {
              await setModel(event.data.model?.id);
              await setStatus("thinking");
              break;
            }
            case "session.execution.started": {
              await setStatus("coding");
              break;
            }
            case "session.tool.called": {
              await setStatus("coding");
              break;
            }
            case "session.text.started":
            case "session.reasoning.started": {
              await setStatus("thinking");
              break;
            }
            case "session.execution.succeeded":
            case "session.execution.failed":
            case "session.execution.interrupted": {
              await setStatus("waiting");
              break;
            }
            case "session.idle": {
              await setStatus("idle");
              break;
            }
            case "session.deleted": {
              currentStatus = "idle";
              currentModelName = null;
              await rpcClient.clearPresence();
              break;
            }
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          log(`Event subscription failed: ${error instanceof Error ? error.message : String(error)}`, "warn");
        }
      }
    })();

    // Track the model used for agent requests
    await ctx.session.hook("context", async (event) => {
      await setModel(event.model?.id);
      await setStatus("thinking");
    });

    // Tool activity
    await ctx.tool.hook("execute.before", async () => {
      await setStatus("coding");
    });

    await ctx.tool.hook("execute.after", async () => {
      await setStatus("thinking");
    });

    return () => {
      controller.abort();
      void rpcClient.disconnect();
    };
  },
});
