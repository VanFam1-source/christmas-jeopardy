# Christmas Jeopardy

A two-team game board: twenty wrapped gifts in the snow, a clue in each. Live at https://ny27.brandonvan.com.

Pick a gift, read the clue, click for the answer, then say who got it. Points go to that team and the turn passes.
A right answer lights more of that team's tree and leaves their bauble on the shelf. A wrong answer costs nothing.
The Graphics button switches between auto, plain (no 3D), lite (faster, what TVs and consoles get), medium (the full look at 810 lines) and high.
Undo takes back the last score. The minus and plus on a plaque fix a score by hand. A refresh keeps the game.
Keys: arrows and Enter pick a gift, Space shows the answer, Y or N scores it.

- `index.html` is the whole game in one file. It also runs opened straight from disk. It is built: do not edit it.
- Clues and answers: `src/clues.js`. Then `npm install` once and `npm run build`.
- `src/state.js` rules, `src/scene.js` 3D stage, `src/textures.js` painted textures, `src/sound.js` sounds, `src/main.js` screens.
- `node tests/state-test.js` checks the rules. `node tests/play-test.js [folder]` plays a full game in a browser.
- Hosting: GitHub Pages from main, root. `CNAME` holds the address; do not delete it.
- Fonts (Rozha One, Instrument Sans) are under the Open Font License, in `src/fonts/`. three.js is MIT.
