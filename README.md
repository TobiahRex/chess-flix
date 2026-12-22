# Chess Flix

Import a PGN or FEN, replay a game, follow Stockfish’s evaluation, and compare candidate lines from the selected position. The archive opens standard games from the TobiahsRex Chess.com account.

## Hosted app

RexDev hosts the React static site and the Docker service that runs Go, the Python adapter and Stockfish. Production builds default to that service. The archive reads public games and portraits from Chess.com. [Open Chess Flix](https://chess-flix-ui.onrender.com/)

## Local development

Start the sibling chess-flix-server on port 5001, install this repository’s dependencies with Yarn Classic, and run `yarn start`. Set `REACT_APP_API_URL` for another API. The site reads that value at build time.

## How a study runs

Components render Redux state and dispatch user actions. The study domain owns move history, PGN/FEN, numbering, and score presentation. Redux reducers project the game, selected ply, candidate lines, and archive. Sagas coordinate analysis streams, cancellation, playback, archive requests and clipboard operations. The entry point injects HTTP and browser capabilities into the sagas. No component opens a stream or starts a timer.

The API sends one game evaluation per ply and one event per completed candidate line. Seeking to a different position cancels its old variation subscription. PGN export includes the active game. FEN export follows the selected board.

## Verification

Run `CI=true yarn test --watchAll=false --runInBand` and `yarn build`. With Chrome installed and the API and UI running, `yarn test:browser` exercises the study controls and a live archive month. Set `STUDY_URL` to check a deployment or `TRACE_PATH` to save a Playwright trace.

Move review includes a plain-language observation and a turning-point shortcut when Stockfish detects a newly allowed or missed mate or a loss of at least one pawn of evaluation. Compare moves replays the game and engine choice from the position before the move. Compare replies starts both boards after it. Candidate moves appear as soon as Stockfish ranks them, and can be opened while the continuations are still being calculated.
