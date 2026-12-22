# Chess Flix

The study opens at the critical move of Fool’s mate. Play out the queen’s reply or try a different pawn move on the same board. The Game menu lets you start a game, import PGN or FEN, export notation, or open a game from the TobiahsRex Chess.com archive.

## Hosted app

RexDev hosts the React static site and the Docker service that runs Go, the Python adapter and Stockfish. Production builds default to that service. The archive reads public games and portraits from Chess.com. [Open Chess Flix](https://chess-flix-ui.onrender.com/)

## Local development

Start the sibling chess-flix-server on port 5001, install this repository’s dependencies with Yarn Classic, and run `yarn start`. Set `REACT_APP_API_URL` for another API. The site reads that value at build time.

## How a study runs

Components render Redux state and dispatch user actions. The study domain owns move history, PGN/FEN, numbering, and score presentation. Redux reducers project the game, selected ply, candidate lines, and archive. Sagas coordinate analysis streams, cancellation, playback, archive requests and clipboard operations. The entry point injects HTTP and browser capabilities into the sagas. No component opens a stream or starts a timer.

The API sends one game evaluation per ply and one event per completed candidate line. Each candidate search streams into its source snapshot even while you explore another branch. Opening another game cancels the prior study’s searches. PGN export includes the active game. FEN export follows the selected board.

## Verification

Run `CI=true yarn test --watchAll=false --runInBand` and `yarn build`. With Chrome installed and the API and UI running, `yarn test:browser` exercises the study controls and a live archive month. Set `STUDY_URL` to check a deployment or `TRACE_PATH` to save a Playwright trace.

Game review pairs the selected move with a plain-language explanation and a turning-point shortcut when Stockfish detects a newly allowed or missed mate or a loss of at least one pawn of evaluation. Open a reply, a preferred move, or a ranked candidate to explore it on the study board. Return revisits the immediate parent snapshot. Candidate moves appear as soon as Stockfish ranks them and can be opened while continuations are being calculated.

## Position tree

Choose a move in Game review and select **Engine lines → Analyze position**. Each ranked move becomes a child in the position tree. Open a candidate, review its continuation, and analyze again to grow the next level. **Save position** records the current board and move history even without an engine search.

Open **Position tree** beneath playback to jump to a snapshot by move, level, and parent number. The arrows visit snapshots in level order (breadth-first) or depth-first order. Repeating a search reuses children reached by the same move. The current tree survives a reload in the same browser tab. Opening or importing another game starts a new tree.

**Position story** reads the selected board in everyday language. Opening the tab requests an AI reading using a board image and engine-checked facts. Playback pauses readings until the board settles. Returning to a position reuses its reading.
