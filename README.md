# Chess Analysis Mini App

The GitHub Pages app reads a PGN game, displays a navigable chessboard and
analyzes each move locally in a web worker. It does not open the external
Arslanov Chess site or send game data to a server.

Players can paste PGN or load a `.pgn`/`.txt` file, select quick, balanced, or
deeper analysis, stop a long run, and review engine recommendations and move
quality. The evaluation graph is clickable, the board can be flipped, results
can be downloaded as CSV, and arrow keys step through the game.

## Development

- `npm install` installs the PGN parser and JavaScript chess engine.
- `npm test` runs PGN and engine tests.
- `npm run build` creates the browser bundles `app.js` and
  `analysis-worker.js` served by GitHub Pages.

Third-party license texts are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).