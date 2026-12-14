# BLUESTAIN — Survive the Night

A browser-based horror story and zombie survival game set in BLUESTAIN. Bluestane—the graveyard creature who learns names and appears without moving—appears throughout the bilingual experience.

> This is my first website and first public GitHub project. I built it as a learning project to practice HTML, CSS, JavaScript, game logic, bilingual content, Git, GitHub, and website hosting.

## Play

- Collect five lanterns.
- Avoid zombies and protect all three hearts.
- Reach the east gate after every lantern is collected.
- Survive as long as possible and beat your local best score.

## Controls

- **Move:** Arrow keys or W, A, S, D
- **Pause:** P or Escape
- **Restart:** Enter after a win or loss
- **Mobile:** Drag on the game or use the on-screen direction buttons

## Features

- Responsive HTML5 Canvas zombie game
- English and Somali story modes
- Persistent language preference and high score
- Keyboard, pointer, and touch controls
- Generated sound effects and jump scares
- Reduced-motion support
- Cinematic horror theme with fog, grain, and lantern lighting
- Full bilingual story reader in `story.html`
- Bluestane character artwork and intensified jump-scare effects
- No build step or external JavaScript framework
- Endless procedurally generated stages
- Real blocking walls with synchronized canvas collision
- Stage difficulty that increases zombie count and speed
- Saved best stage and best score

## Run locally

GitHub Pages is the simplest way to publish this static project.

For local testing, run one of these commands from the project folder:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Project files

```text
index.html                 BLUESTAIN landing page
 game.html                 Dedicated endless survival game
levels.html                Stage overview and saved records
story.html                 Full bilingual story reader
404.html                   Branded GitHub Pages not-found page
styles/game.css            Game canvas, HUD, and controls
styles/levels.css          Endless progression cards
styles/story.css           Story reader layout and typography
styles/cinematic.css       Shared cinematic horror presentation
js/game/endless-game.js    Endless generation, walls, combat, and game loop
js/story-reader.js         Markdown story loader and language switching
assets/bluestane.svg       Bluestane character artwork
assets/favicon.svg         Website favicon
zombiestory.md             Original English story file
zombiestory-so.md          Original Somali story file
```

The website is split into landing, game, levels, and story pages. It uses plain HTML, CSS, and JavaScript, so no build tool or Python server is needed for GitHub Pages.

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- HTML5 Canvas and Web Audio
- Git and GitHub Pages

## Publishing to GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose the `main` branch and `/ (root)` folder.
5. Save and wait for GitHub Pages to publish the site.

## Future ideas

- Difficulty rounds and more enemy types
- A proper tutorial
- Saved statistics
- Additional story chapters and choices
- A Python-powered global leaderboard
- A dedicated story reader page
- Artwork and original sound tracks

Python is not required today because GitHub Pages hosts static websites. Python could be added later if the project needs accounts, cloud saving, or a global leaderboard.

## License

Choose an open-source license before publishing if other people should be able to reuse or contribute to the code. A common choice for a beginner project is the MIT License.
