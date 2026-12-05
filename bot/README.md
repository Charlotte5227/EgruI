# EgruI Discord Bot

Node.js 24.17+ Discord bot starter that reads and writes the same shared state as the EgruI operations site. Player replies are ephemeral and are filtered to the requesting Discord account.

## Current commands

- `/explorer create name personality`: creates a player-owned explorer in the room marked as the initial room in the operations site, with the specified initial 10万円.
- `/explorer list`: lists only the caller's explorers.
- `/status`: privately shows the caller's explorer status.
- `/handoff reason`: privately sends a request to the operator queue.
- `/operator status`, `/operator pause`, `/operator resume`, `/operator handoffs`, `/operator handoff-close id`: operator-only status and handoff controls.

If no room is marked as the initial room, creation is held without changing shared data. Create and mark the initial room in the operations site first. The operations site UI continues to be the operator interface.

## Run

1. Create a Discord application and bot in the Discord Developer Portal. Keep its token private.
2. Copy `.env.example` to `.env`, then set `DISCORD_TOKEN` and `DISCORD_CLIENT_ID`. Optionally set `DISCORD_GUILD_ID` to register commands in a test server first. Set `OPERATOR_ROLE_IDS` to the comma-separated IDs of the Discord roles allowed to use `/operator`.
3. Run `npm install`.
4. Run `npm run register-commands` once, then `npm start`.

Docker is also supported. Pass the same variables through the container environment; never bake `.env` or tokens into the image.

## Shared data and boundaries

The bot uses `GET /api/state` and compare-and-swap `POST /api/state`. A 409 response causes it to reload and reapply a single interaction. Discord interaction IDs are kept as short-lived receipts in the shared document so a retried interaction does not create a second explorer after an uncertain network result.

The existing API is intentionally unauthenticated and the shared state is public. Discord snowflake IDs are stored on explorer records to associate them with their owner; bot replies never include another player's records. Do not store tokens, API keys, private rulebooks, or operator-only notes in the repository or player messages.

The current commands only cover the first integration phase. They do not decide door prices, events, item effects, bodily survival, death, return, or void. Those need their deterministic rules and AI/operator handoff implemented as separate operations before they can affect the game. See [STATUS.md](STATUS.md) for the implementation boundary and setup requirements.

## Rule knowledge

Operator and player rulebooks should be supplied to the running service through a private runtime source or secured knowledge provider. Do not place the operator rulebook in this public repository. AI providers are not enabled in this initial phase, and no model output is allowed to mutate state.

