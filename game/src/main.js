// Boot and the one loop: the game advances on requestAnimationFrame, the
// renderer paints what is there, and the state machine in game.js owns every
// rule. Screens: title, map, combat, reward, rest, treasure, victory, gameover.
//
// ?seed=N fixes the run. ?shot=start|play|action|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. The staged frame is the real game,
// played forward by its own autopilot from a fixed seed.
import { FIELD, WINS_KEY } from './config.js';
import { createRandom } from './random.js';
import { createGame } from './game.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const game = createGame(createRandom(seed), audio);
const renderer = createRenderer(canvas);

// Debug/test hook: the playtest drives the same game object a player uses.
window.__ember = { game, state: game.state };

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function readWins() {
  try {
    return Number.parseInt(window.localStorage.getItem(WINS_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveWins(value) {
  try {
    window.localStorage.setItem(WINS_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the count then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  // A victory in the end scene is worth remembering between visits.
  if (game.state.screen === 'victory') saveWins(readWins() + 1);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, game.state.screen, { hoverCard: -1 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  return scene;
}

function runGame() {
  const input = createInput(canvas, game, audio);
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    game.update(dt);
    const ui = { hoverCard: input.hoverCard };
    renderer.draw(game.state, game.state.screen, ui);
    const screen = game.state.screen;
    if (screen === 'combat' && game.state.combat) {
      announce(`Combat, turn ${game.state.combat.turn}. ${game.state.combat.energy} energy, ${game.state.combat.hand.length} cards in hand.`);
    } else if (screen === 'map') {
      announce('Choose a room on the map.');
    }
  }

  announce('Emberfall Deck. Click Begin the Run to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
