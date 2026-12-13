# Chess Analysis Mini App

The GitHub Pages app reads a PGN game, displays a navigable, playable chessboard
and analyzes each move locally with Stockfish 19. It does not open the external
Arslanov Chess site or send game data to a server.

Players can paste PGN or load a `.pgn`/`.txt` file, select quick, balanced, or
deeper analysis, stop a long run, and review engine recommendations and move
quality. The board shows a move arrow, supports legal moves and promotion, and
can be flipped. The evaluation graph is clickable, results can be downloaded
as CSV, and arrow keys step through the game.

## Development

- `npm install` installs the PGN parser and build tools.
- `npm test` runs PGN, Stockfish UCI, and report tests.
- `npm run build` creates `app.js`; the Stockfish worker and WASM files are
  served from `assets/stockfish/`.

Third-party license texts are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).