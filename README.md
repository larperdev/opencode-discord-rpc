# opencode-discord-rpc

Discord Rich Presence plugin for **OpenCode V2** — show your AI-assisted coding activity in Discord.

![Discord Rich Presence preview](assets/discord-rich-presence.png)

This is a V2 port of [phoenixak/opencode-discord-rpc](https://github.com/phoenixak/opencode-discord-rpc). The upstream package targets the V1 plugin API and fails to load on OpenCode V2 (`Plugin must export a default definition with an id and an effect or setup function`), so this port uses `Plugin.define` and the V2 event/hook APIs.

## Features

- Shows the current AI model being used
- Displays session elapsed time
- Shows activity status (`Coding...`, `Thinking...`, `Waiting for input...`, `Idle`)
- Clickable button to visit [opencode.ai](https://opencode.ai)
- Auto-reconnects if Discord restarts
- Zero configuration needed

## Requirements

- OpenCode V2 (tested on `v2.4.5`)
- Discord Desktop App running on the same machine

## Installation

Clone this repo into your global OpenCode plugins directory and install its dependencies:

```sh
git clone https://github.com/larperdev/opencode-discord-rpc.git ~/.config/opencode/plugins/opencode-discord-rpc
cd ~/.config/opencode/plugins/opencode-discord-rpc
npm install --omit=dev
```

Then add the plugin to `~/.config/opencode/opencode.json` (or `opencode.jsonc`):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    "./plugins/opencode-discord-rpc"
  ]
}
```

OpenCode loads local plugins from `~/.config/opencode/plugins/` automatically, but listing it under `plugins` makes it explicit and visible in `opencode plugin list`.

Verify it loaded:

```sh
opencode plugin list
```

You should see an entry like:

```
ID                    VERSION  SOURCE
opencode-discord-rpc  local    /home/<you>/.config/opencode/plugins/opencode-discord-rpc
```

Changes apply live, but you can force a full reload with:

```sh
opencode service restart
```

## How It Works

Once loaded, the plugin connects to Discord and updates Rich Presence in real time:

- `Coding...` — when a session starts, an execution starts, or a tool is running
- `Thinking...` — when the model is generating a response
- `Waiting for input...` — when an execution finishes
- `Idle` — when a session goes idle

It uses these V2 events/hooks:

- `session.created`, `session.deleted`, `session.idle`
- `session.execution.started` / `succeeded` / `failed` / `interrupted`
- `session.step.started`, `session.model.selected`
- `session.tool.called`, `session.text.started`, `session.reasoning.started`
- `ctx.session.hook("context")` for model detection
- `ctx.tool.hook("execute.before")` and `ctx.tool.hook("execute.after")` for tool activity

## Rich Presence Display

```
┌─────────────────────────────────────────┐
│ [OpenCode Logo]                         │
│                                         │
│ Using qwen3.8-27b                       │
│ Coding...                               │
│ 01:23:45 elapsed                        │
│                                         │
│ [ Visit OpenCode.ai ]                   │
└─────────────────────────────────────────┘
```

## Configuration

The plugin works out of the box. Advanced options use environment variables:

| Variable | Description | Default |
| --- | --- | --- |
| `OPENCODE_DISCORD_ENABLED` | Set to `"false"` to disable | `"true"` |
| `OPENCODE_DISCORD_CLIENT_ID` | Use your own Discord Application | Built-in |
| `OPENCODE_DISCORD_RETRY_INTERVAL` | Reconnect interval (ms) | `15000` |
| `OPENCODE_DISCORD_MAX_RETRIES` | Max reconnection attempts | `5` |

## Troubleshooting

### Rich Presence not showing

1. Make sure the **Discord desktop app** is running (this does not work with Discord in a browser).
2. In Discord, enable **Settings → Activity Privacy → Display current activity as a status message**.
3. Check `opencode plugin list` and the OpenCode log (`~/.local/share/opencode/log/opencode.log`) for plugin load errors.
4. Reload with `opencode service restart` if needed.

### Connection errors

The plugin retries if Discord isn't available:

- `"Discord is not running or not accessible"` — Discord desktop app is closed
- `"Max retry attempts reached"` — Discord wasn't found after several attempts; restart OpenCode once Discord is running

## Privacy

This plugin does **not** display:

- Your project name or path
- File names or contents
- Any code or conversation content

It only shows:

- The AI model being used
- Your activity status
- How long the session has been active

## Credits

- Original plugin: [phoenixak/opencode-discord-rpc](https://github.com/phoenixak/opencode-discord-rpc) (MIT)
- Uses [@xhayper/discord-rpc](https://github.com/xhayper/discord-rpc) for Discord IPC communication
- Built for [OpenCode](https://opencode.ai)

## License

MIT — see [LICENSE](LICENSE).
