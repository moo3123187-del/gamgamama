# Terrafall server

You do not need this server to play with a friend. In the game, open
**Play with a friend**, host a world, and share the 5-letter code. The two
browsers connect to each other.

Run this server only if you want a fixed shared world that stays online, or a
private arcade on your own network. It does two jobs:

1. It serves the whole arcade site, so you can play Terrafall at
   `http://localhost:8787/games/terrafall/`.
2. It keeps a shared world for players in the same room, and saves the world
   edits to disk.

It uses only Node built-ins. There is no `npm install` step and no database.

## Start

Use Node 20 or newer:

```bash
node games/terrafall/server/server.mjs
```

Then open:

```
http://localhost:8787/games/terrafall/
```

Click **Play with a friend**, then **Create room**. Share the 5-letter room
code. Friends can join with that code.

## Share ownership

The server has two owner slots.

1. The first owner opens the **Shared world** panel in the game.
2. Click **Co-owner invite code**. Six letters appear. The code works for 15
   minutes and can be used once.
3. The second person joins the room, opens the same panel, enters the code in
   **Become a co-owner** and clicks **Claim**. That person is now an owner.

Both owners can remove a player and reset the world. The world edits stay on
the server, so both owners can use them at different times.

## Files and settings

- `PORT` sets the port. Default: `8787`.
- `DATA_DIR` sets where `rooms.json` is stored. Default:
  `games/terrafall/server/data/`.
- The data folder must be writable. Back up `rooms.json` to keep a world.
- Rooms are stored by code. Only changed tiles are saved; the terrain comes
  from the room seed.

## Put it online

The site on GitHub Pages is static. It cannot run this server. To play online:

1. Run this server on a Node host, or on a computer that other players can
   reach.
2. Open the game from that server's address.
3. Use an HTTPS address so the browser can open a secure WebSocket (`wss://`).

For a quick internet test, a tunnel to `localhost:8787` also works, as long as
it gives you an HTTPS address.

## Limits

- Up to 8 players in one room.
- World edits, players, chat and the time of day are relayed and saved.
  Monsters and bosses are simulated on each player's machine.
- The server trusts the room code as the join password. Do not share a code in
  public if you want a private game.
- This is not a secure account system. Owner tokens are stored in the room file
  and in the browser that created the room. Keep the file private.

## Test

```bash
node games/terrafall/server/test.mjs
```

The test starts the server on a temporary port and data folder, creates a room,
claims a second owner, relays a tile edit, restarts the server, and checks that
the edit was saved. It then removes the temporary folder.
