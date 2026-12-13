# Chess Analysis Mini App

The GitHub Pages app reads a PGN game, displays a navigable chessboard and
analyzes each move locally in a web worker. It does not open the external
Arslanov Chess site or send game data to a server.

## Development

- `npm install` installs the PGN parser and JavaScript chess engine.
- `npm test` runs PGN and engine tests.
- `npm run build` creates the browser bundles `app.js` and
  `analysis-worker.js` served by GitHub Pages.

Third-party license texts are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).