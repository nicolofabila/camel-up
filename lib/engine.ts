// Pure game rules. No I/O here: the clock and the dice are passed in.
export const RACERS = ['red', 'blue', 'yellow', 'green', 'pink'] as const;
export const SLEEPERS = ['white', 'black'] as const;
export type Racer = (typeof RACERS)[number];
export type Sleeper = (typeof SLEEPERS)[number];
export type Camel = Racer | Sleeper;
export type Die = Racer | 'sleep';
export type Pile = 'winner' | 'loser';
export type Level = 'easy' | 'hard';

export const SPACES = 18;
export const FINISH = SPACES + 1;
export const DICE_PER_LEG = 5;
export const MAX_PLAYERS = 9;
export const TICKETS = [5, 3, 2, 2];
export const RACE_PAYOUT = [8, 5, 3, 2, 1];
export const START_COINS = 3;
export const TEAM_MIN = 4;       // partners need at least this many players
export const NUDGE_MS = 60_000;
export const SUMMARY_MS = 30_000;
/** Bots wait this long, so people can follow what just happened. */
export const BOT_MS = 1400;
/** After a roll the next turn starts this much later, so every phone can watch the dice land. */
export const ROLL_MS = 2200;

/** board[space] lists the camels standing there, bottom first. Index 0 is unused. */
export type Board = Camel[][];
export type Tile = { space: number; dir: 1 | -1; owner: string };
export type Rolled = { camel: Camel; n: number };
export type Rng = () => number;

export type Player = {
  id: string; token: string; name: string; tag: string; bot: Level | null;
  coins: number; used: Racer[]; ready: boolean; face: number;
};
export type LogEntry = {
  who?: string; kind: 'note' | 'roll' | 'leg' | 'race' | 'tile' | 'hit' | 'leads' | 'wins' | 'team';
  text?: string; camel?: Camel; n?: number; pile?: Pile; dir?: 1 | -1; mate?: string;
};
export type ChatLine = { id: number; who: string; name: string; face: number; text: string; at: number };
export const CHAT_MAX = 80;
export const EMOTES = ['laugh', 'groan', 'shock', 'cry', 'rage', 'love'] as const;
export type Emote = (typeof EMOTES)[number];
export type Reaction = { id: number; who: string; name: string; face: number; emote: Emote; at: number };
export const REACT_GAP = 700;
export type RaceBet = { owner: string; camel: Racer };
export type Ticket = { owner: string; camel: Racer; value: number };
export type RollEvent = {
  id: number; player: string; camel: Camel; n: number; group: Camel[]; from: number; to: number;
  hit: Tile | null; board: Board; dice: Rolled[];
};
export type Summary = {
  leg: number; first: Racer; second: Racer;
  rows: { id: string; tickets: { camel: Racer; value: number; won: number }[]; bonus?: number; total: number; coins: number }[];
};
export type Final = {
  winner: Racer; loser: Racer;
  piles: Record<Pile, { owner: string; camel: Racer; won: number }[]>;
};
export type State = {
  v: number; code: string; phase: 'lobby' | 'play' | 'summary' | 'over'; host: string;
  timer: 0 | 30 | 60; players: Player[]; turn: number; turnAt: number; phaseAt: number; leg: number;
  board: Board; dice: Rolled[]; tiles: Tile[]; tickets: Ticket[]; race: Record<Pile, RaceBet[]>; teams: [string, string][];
  events: RollEvent[]; nextEvent: number; log: LogEntry[]; summary: Summary | null; final: Final | null;
  chat: ChatLine[]; reacts: Reaction[];
};

export type Action =
  | { type: 'addBot'; level: Level }
  | { type: 'remove'; id: string }
  | { type: 'timer'; value: 0 | 30 | 60 }
  | { type: 'start' }
  | { type: 'roll' }
  | { type: 'leg'; camel: Racer }
  | { type: 'race'; camel: Racer; pile: Pile }
  | { type: 'tile'; space: number; dir: 1 | -1 }
  | { type: 'team'; id: string }
  | { type: 'chat'; text: string }
  | { type: 'react'; emote: Emote }
  | { type: 'ready' }
  | { type: 'nudge' }
  | { type: 'again' }
  | { type: 'leave' };

export class GameError extends Error {}
const fail = (m: string): never => { throw new GameError(m); };

export const isSleeper = (c: Camel): c is Sleeper => c === 'white' || c === 'black';
export const camelName = (c: Camel) => (c === 'yellow' ? 'Gold' : c[0].toUpperCase() + c.slice(1));
const emptyBoard = (): Board => Array.from({ length: FINISH + 1 }, () => []);
const pick = <T,>(a: readonly T[], rng: Rng) => a[Math.floor(rng() * a.length)];
const d3 = (rng: Rng) => 1 + Math.floor(rng() * 3);
function shuffle<T>(a: T[], rng: Rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- movement ---------- */

export type Move = { board: Board; group: Camel[]; from: number; to: number; hit: Tile | null; finished: boolean };

export function moveCamel(board: Board, camel: Camel, n: number, tiles: Tile[]): Move {
  const b = board.map((s) => s.slice());
  const from = b.findIndex((s) => s.includes(camel));
  const at = b[from].indexOf(camel);
  let group = b[from].splice(at);
  const step = isSleeper(camel) ? -1 : 1;
  let to = from + step * n;
  if (step < 0 && to < 1) {
    // A sleepwalker wanders back over the line: its riders hop off on space 1, it carries on round.
    b[1].push(...group.filter((c) => !isSleeper(c)));
    group = group.filter(isSleeper);
    to += SPACES;
  }
  let hit: Tile | null = null;
  let under = false;
  if (to <= SPACES) {
    hit = tiles.find((t) => t.space === to) ?? null;
    if (hit) {
      to += step * hit.dir;
      under = hit.dir < 0;
      if (step < 0 && to > SPACES) to = 1;
    }
  }
  const finished = to > SPACES;
  if (finished) to = FINISH;
  if (under) b[to].unshift(...group); else b[to].push(...group);
  return { board: b, group, from, to, hit, finished };
}

/** Racers, leader first. */
export function ranking(board: Board): Racer[] {
  const out: Racer[] = [];
  for (let s = board.length - 1; s > 0; s--)
    for (let i = board[s].length - 1; i >= 0; i--) { const c = board[s][i]; if (!isSleeper(c)) out.push(c); }
  return out;
}

export function diceLeft(dice: Rolled[]): Die[] {
  const gone = new Set<Die>(dice.map((d) => (isSleeper(d.camel) ? 'sleep' : d.camel)));
  return ([...RACERS, 'sleep'] as Die[]).filter((d) => !gone.has(d));
}

function throwDie(left: Die[], rng: Rng): Rolled {
  const die = pick(left, rng);
  return { camel: die === 'sleep' ? pick(SLEEPERS, rng) : die, n: d3(rng) };
}

export function tileSpaces(board: Board, tiles: Tile[], owner: string): number[] {
  const others = tiles.filter((t) => t.owner !== owner);
  const out: number[] = [];
  for (let s = 2; s <= SPACES; s++)
    if (!board[s].length && !others.some((t) => Math.abs(t.space - s) <= 1)) out.push(s);
  return out;
}

export const partnerOf = (teams: [string, string][], id: string): string | null => {
  const t = teams.find((q) => q.includes(id));
  return t ? (t[0] === id ? t[1] : t[0]) : null;
};
/** Who this player could team up with for the rest of the leg. */
export function openPartners(s: { players: { id: string }[]; teams: [string, string][] }, id: string): string[] {
  if (s.players.length < TEAM_MIN || partnerOf(s.teams, id)) return [];
  return s.players.map((p) => p.id).filter((q) => q !== id && !partnerOf(s.teams, q));
}

export const nextTicket = (tickets: Ticket[], camel: Racer): number | null =>
  TICKETS[tickets.filter((t) => t.camel === camel).length] ?? null;

/* ---------- rooms ---------- */

export function cleanName(raw: unknown): string {
  return String(raw ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8).trim();
}

/** Three-character label used where a full name does not fit. Always unique in the room. */
function makeTag(name: string, players: Player[]): string {
  const taken = new Set(players.map((p) => p.tag));
  const base = name.replace(/ /g, '');
  const plain = /^BOT\d$/.test(base) ? 'B' + base[3] : base.slice(0, 3);
  if (!taken.has(plain)) return plain;
  for (let i = 2; ; i++) { const t = base.slice(0, 2) + i; if (!taken.has(t)) return t; }
}

const newPlayer = (id: string, token: string, name: string, players: Player[], bot: Level | null): Player => ({
  id, token, name, tag: makeTag(name, players), bot, coins: START_COINS, used: [], ready: false,
  face: Array.from({ length: MAX_PLAYERS }, (_, i) => i).find((i) => !players.some((q) => q.face === i)) ?? 0,
});

export function createRoom(code: string, id: string, token: string, rawName: unknown, now: number): State {
  const name = cleanName(rawName) || fail('Enter a name first');
  return {
    v: 0, code, phase: 'lobby', host: id, timer: 30, players: [newPlayer(id, token, name, [], null)],
    turn: 0, turnAt: now, phaseAt: now, leg: 0, board: emptyBoard(), dice: [], tiles: [], tickets: [],
    race: { winner: [], loser: [] }, teams: [], events: [], nextEvent: 1, log: [], summary: null, final: null, chat: [], reacts: [],
  };
}

export function joinRoom(s: State, id: string, token: string, rawName: unknown) {
  const name = cleanName(rawName) || fail('Enter a name first');
  if (s.phase !== 'lobby') fail('That race has already started');
  if (s.players.length >= MAX_PLAYERS) fail('That room is full');
  if (s.players.some((p) => p.name === name)) fail('That name is taken in this room');
  s.players.push(newPlayer(id, token, name, s.players, null));
}

function startRace(s: State, now: number, rng: Rng) {
  if (s.players.length < 2) fail('Add a bot or wait for a friend');
  for (const p of s.players) { p.coins = START_COINS; p.used = []; p.ready = false; }
  s.board = emptyBoard();
  for (const c of shuffle([...RACERS], rng)) s.board[d3(rng)].push(c);
  for (const c of shuffle([...SLEEPERS], rng)) s.board[FINISH - d3(rng)].push(c);
  Object.assign(s, {
    phase: 'play', leg: 1, dice: [], tiles: [], tickets: [], race: { winner: [], loser: [] }, teams: [],
    events: [], log: [{ kind: 'note', text: 'The race begins' }], summary: null, final: null,
    turn: Math.floor(rng() * s.players.length), turnAt: now, phaseAt: now,
  });
}

/* ---------- playing ---------- */

const say = (s: State, m: LogEntry) => { s.log.push(m); if (s.log.length > 80) s.log.shift(); };
const byId = (s: State, id: string) => s.players.find((p) => p.id === id);
const pay = (p: Player, n: number) => { p.coins = Math.max(0, p.coins + n); };

function scoreLeg(s: State) {
  const [first, second] = ranking(s.board);
  const results = (id: string | null) => s.tickets.filter((t) => t.owner === id)
    .map((t) => ({ camel: t.camel, value: t.value, won: t.camel === first ? t.value : t.camel === second ? 1 : -1 }));
  s.summary = {
    leg: s.leg, first, second,
    rows: s.players.map((p) => {
      const tickets = results(p.id);
      // Partners each also earn the other's single best winning bet. Losses are never shared.
      const bonus = Math.max(0, ...results(partnerOf(s.teams, p.id)).map((t) => t.won));
      const before = p.coins;
      pay(p, tickets.reduce((a, t) => a + t.won, bonus));
      return { id: p.id, tickets, bonus, total: p.coins - before, coins: p.coins };
    }).sort((a, b) => b.coins - a.coins),
  };
}

function scoreRace(s: State) {
  const order = ranking(s.board);
  const target: Record<Pile, Racer> = { winner: order[0], loser: order[order.length - 1] };
  const score = (pile: Pile) => {
    let right = 0;
    return s.race[pile].map((b) => {
      const won = b.camel === target[pile] ? RACE_PAYOUT[right++] ?? 1 : -1;
      const p = byId(s, b.owner);
      if (p) pay(p, won);
      return { ...b, won };
    });
  };
  s.final = { winner: target.winner, loser: target.loser, piles: { winner: score('winner'), loser: score('loser') } };
}

function nextLeg(s: State, now: number) {
  Object.assign(s, { phase: 'play', leg: s.leg + 1, dice: [], tiles: [], tickets: [], teams: [], summary: null, turnAt: now, phaseAt: now });
  for (const p of s.players) p.ready = false;
  say(s, { kind: 'note', text: `Leg ${s.leg}` });
}

function takeTurn(s: State, p: Player, a: Action, now: number, rng: Rng) {
  if (a.type === 'roll') {
    const die = throwDie(diceLeft(s.dice), rng);
    const m = moveCamel(s.board, die.camel, die.n, s.tiles);
    s.board = m.board;
    s.dice.push(die);
    pay(p, 1);
    say(s, { kind: 'roll', who: p.id, camel: die.camel, n: die.n });
    const owner = m.hit && byId(s, m.hit.owner);
    if (owner) { pay(owner, 1); say(s, { kind: 'hit', who: owner.id }); }
    s.events.push({
      id: s.nextEvent++, player: p.id, camel: die.camel, n: die.n, group: m.group, from: m.from, to: m.to,
      hit: m.hit, board: m.board, dice: s.dice.slice(),
    });
    if (s.events.length > 10) s.events.shift();
    s.turn = (s.turn + 1) % s.players.length;
    s.turnAt = now + ROLL_MS;
    if (m.finished) {
      scoreLeg(s); scoreRace(s); s.phase = 'over'; s.phaseAt = now;
      say(s, { kind: 'wins', camel: s.final!.winner });
    } else if (s.dice.length >= DICE_PER_LEG) {
      scoreLeg(s); s.phase = 'summary'; s.phaseAt = now;
      for (const q of s.players) q.ready = !!q.bot;
      say(s, { kind: 'leads', camel: s.summary!.first, n: s.leg });
    }
    return;
  }
  if (a.type === 'leg') {
    if (!RACERS.includes(a.camel)) fail('Unknown camel');
    const value = nextTicket(s.tickets, a.camel) ?? fail('No bets left on that camel');
    s.tickets.push({ owner: p.id, camel: a.camel, value });
    say(s, { kind: 'leg', who: p.id, camel: a.camel, n: value });
  } else if (a.type === 'race') {
    if (!RACERS.includes(a.camel) || (a.pile !== 'winner' && a.pile !== 'loser')) fail('Unknown bet');
    if (p.used.includes(a.camel)) fail('You already used that camel');
    p.used.push(a.camel);
    s.race[a.pile].push({ owner: p.id, camel: a.camel });
    say(s, { kind: 'race', who: p.id, pile: a.pile });
  } else if (a.type === 'tile') {
    if (a.dir !== 1 && a.dir !== -1) fail('Unknown tile');
    if (!tileSpaces(s.board, s.tiles, p.id).includes(a.space)) fail('A tile cannot go there');
    s.tiles = s.tiles.filter((t) => t.owner !== p.id);
    s.tiles.push({ space: a.space, dir: a.dir, owner: p.id });
    say(s, { kind: 'tile', who: p.id, dir: a.dir, n: a.space });
  } else if (a.type === 'team') {
    if (!openPartners(s, p.id).includes(a.id)) fail('You cannot team up with them this leg');
    s.teams.push([p.id, a.id]);
    say(s, { kind: 'team', who: p.id, mate: a.id });
  } else fail('Unknown action');
  s.turn = (s.turn + 1) % s.players.length;
  s.turnAt = now;
}

function leave(s: State, p: Player, now: number, kicked = false) {
  if (s.phase === 'lobby') s.players = s.players.filter((q) => q !== p);
  else { p.bot = 'easy'; p.token = ''; p.ready = true; say(s, { kind: 'note', who: p.id, text: kicked ? 'was kicked' : 'left' }); }
  if (s.phase === 'summary' && s.players.every((q) => q.ready)) nextLeg(s, now);
  if (s.host === p.id) s.host = s.players.find((q) => !q.bot)?.id ?? '';
}

export function act(s: State, playerId: string, a: Action, now: number, rng: Rng) {
  const p = byId(s, playerId) ?? fail('You are not in this room');
  const hostOnly = () => { if (s.host !== p.id) fail('Only the host can do that'); };
  const lobbyOnly = () => { if (s.phase !== 'lobby') fail('The race has already started'); };
  switch (a.type) {
    case 'addBot': {
      hostOnly(); lobbyOnly();
      if (a.level !== 'easy' && a.level !== 'hard') fail('Unknown bot');
      if (s.players.length >= MAX_PLAYERS) fail('The room is full');
      let i = 1; while (s.players.some((q) => q.name === `BOT ${i}`)) i++;
      s.players.push(newPlayer(`b${i}`, '', `BOT ${i}`, s.players, a.level));
      return;
    }
    case 'remove': {
      hostOnly();
      const q = byId(s, a.id) ?? fail('No such player');
      if (q.id === p.id) fail('Use leave instead');
      if (s.phase !== 'lobby' && q.bot) fail('That is already a bot');
      leave(s, q, now, true);
      return;
    }
    case 'timer':
      hostOnly(); lobbyOnly();
      if (![0, 30, 60].includes(a.value)) fail('Unknown timer');
      s.timer = a.value; return;
    case 'start': hostOnly(); lobbyOnly(); startRace(s, now, rng); return;
    case 'leave': leave(s, p, now); return;
    case 'chat': {
      const text = typeof a.text === 'string' ? [...a.text.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()].slice(0, CHAT_MAX).join('') : '';
      if (!text) fail('Write a message first');
      if (s.chat.some((c) => c.who === p.id && now - c.at < 700)) fail('One message at a time');
      s.chat.push({ id: (s.chat.at(-1)?.id ?? 0) + 1, who: p.id, name: p.name, face: p.face, text, at: now });
      if (s.chat.length > 40) s.chat.shift();
      return;
    }
    case 'react': {
      if (!EMOTES.includes(a.emote)) fail('Unknown reaction');
      const past = s.reacts ?? [];                      // rooms opened before reactions existed have none
      if (past.some((r) => r.who === p.id && now - r.at < REACT_GAP)) fail('One reaction at a time');
      s.reacts = [...past, { id: (past.at(-1)?.id ?? 0) + 1, who: p.id, name: p.name, face: p.face, emote: a.emote, at: now }].slice(-20);
      return;
    }
    case 'ready':
      if (s.phase !== 'summary') return;
      p.ready = true;
      if (s.players.every((q) => q.ready)) nextLeg(s, now);
      return;
    case 'again':
      if (s.phase !== 'over') return;
      s.phase = 'lobby'; s.phaseAt = now; s.summary = null; s.final = null;
      s.players = s.players.filter((q) => !q.bot || q.id.startsWith('b'));
      return;
    case 'nudge':
      if (s.phase !== 'play' || now - s.turnAt < NUDGE_MS) fail('Give them a little longer');
      autoPlay(s, now, rng); return;
    default:
      if (s.phase !== 'play') fail('Wait for the race to start');
      if (s.players[s.turn].id !== p.id) fail('It is not your turn');
      takeTurn(s, p, a, now, rng);
  }
}

function autoPlay(s: State, now: number, rng: Rng) {
  const p = s.players[s.turn];
  takeTurn(s, p, p.bot ? chooseBot(s, p, rng) : { type: 'roll' }, now, rng);
}

/** Moves the room on when nobody has to click: bots, turn timers and the leg summary. */
export function tick(s: State, now: number, rng: Rng): boolean {
  if (s.phase === 'summary' && now - s.phaseAt > SUMMARY_MS) { nextLeg(s, now); return true; }
  if (s.phase !== 'play') return false;
  const p = s.players[s.turn];
  const wait = p.bot ? BOT_MS : s.timer ? s.timer * 1000 + 1500 : Infinity;
  if (now - s.turnAt < wait) return false;
  autoPlay(s, now, rng);
  return true;
}

/* ---------- bots ---------- */

type Position = Pick<State, 'board' | 'dice'>;
function simulate(s: Position, rng: Rng, wholeRace: boolean, tiles: Tile[], landed?: Map<number, number>): Board {
  let board = s.board, dice = s.dice.slice();
  for (let guard = 0; guard < 400; guard++) {
    if (dice.length >= DICE_PER_LEG) { if (!wholeRace) break; dice = []; tiles = []; }
    const die = throwDie(diceLeft(dice), rng);
    dice.push(die);
    const m = moveCamel(board, die.camel, die.n, tiles);
    if (landed && !m.hit && m.to <= SPACES) landed.set(m.to, (landed.get(m.to) ?? 0) + 1);
    board = m.board;
    if (m.finished) break;
  }
  return board;
}

export type Odds = Record<Racer, { first: number; second: number; win: number; lose: number }>;
/** Chances from public information only: the board, the dice already out and the tiles. */
export function oddsFor(s: Position, tiles: Tile[], rng: Rng, legs = 1500, races = 400): Odds {
  const out = Object.fromEntries(RACERS.map((c) => [c, { first: 0, second: 0, win: 0, lose: 0 }])) as Odds;
  for (let i = 0; i < legs; i++) {
    const [a, b] = ranking(simulate(s, rng, false, tiles));
    out[a].first += 1 / legs; out[b].second += 1 / legs;
  }
  for (let i = 0; i < races; i++) {
    const o = ranking(simulate(s, rng, true, tiles));
    out[o[0]].win += 1 / races; out[o[o.length - 1]].lose += 1 / races;
  }
  return out;
}

export function chooseBot(s: State, p: Player, rng: Rng): Action {
  const open = RACERS.filter((c) => nextTicket(s.tickets, c) !== null);
  const free = RACERS.filter((c) => !p.used.includes(c));
  const spaces = tileSpaces(s.board, s.tiles, p.id);
  const mates = openPartners(s, p.id).filter((id) => s.tickets.some((t) => t.owner === id));
  if (p.bot !== 'hard') {
    const r = rng();
    const order = ranking(s.board);
    if (r < 0.35 && open.length) return { type: 'leg', camel: order.slice(0, 3).find((c) => open.includes(c) && rng() < 0.6) ?? pick(open, rng) };
    if (r < 0.45 && spaces.length) return { type: 'tile', space: pick(spaces, rng), dir: rng() < 0.6 ? 1 : -1 };
    if (r < 0.52 && s.leg > 1 && free.length) {
      const pile: Pile = rng() < 0.5 ? 'winner' : 'loser';
      const ranked = order.filter((c) => free.includes(c));
      return { type: 'race', pile, camel: pile === 'winner' ? ranked[0] : ranked[ranked.length - 1] };
    }
    if (r > 0.92 && mates.length) return { type: 'team', id: pick(mates, rng) };
    return { type: 'roll' };
  }
  const N = 300, R = 120;
  const first = new Map<Racer, number>(), second = new Map<Racer, number>(), landed = new Map<number, number>();
  for (let i = 0; i < N; i++) {
    const [a, b] = ranking(simulate(s, rng, false, s.tiles, landed));
    first.set(a, (first.get(a) ?? 0) + 1 / N); second.set(b, (second.get(b) ?? 0) + 1 / N);
  }
  let best: Action = { type: 'roll' }, value = 1;
  const offer = (a: Action, v: number) => { if (v > value) { best = a; value = v; } };
  for (const c of open) {
    const f = first.get(c) ?? 0, t = second.get(c) ?? 0;
    offer({ type: 'leg', camel: c }, f * nextTicket(s.tickets, c)! + t - (1 - f - t));
  }
  for (const id of mates)
    offer({ type: 'team', id }, 0.9 * Math.max(...s.tickets.filter((t) => t.owner === id).map((t) => (first.get(t.camel) ?? 0) * t.value + (second.get(t.camel) ?? 0))));
  if (!s.tiles.some((t) => t.owner === p.id))
    for (const sp of spaces) offer({ type: 'tile', space: sp, dir: rng() < 0.5 ? 1 : -1 }, (landed.get(sp) ?? 0) / N);
  if (free.length && (s.leg > 1 || rng() < 0.2)) {
    const win = new Map<Racer, number>(), lose = new Map<Racer, number>();
    for (let i = 0; i < R; i++) {
      const o = ranking(simulate(s, rng, true, s.tiles));
      win.set(o[0], (win.get(o[0]) ?? 0) + 1 / R); lose.set(o[4], (lose.get(o[4]) ?? 0) + 1 / R);
    }
    for (const pile of ['winner', 'loser'] as Pile[]) {
      // Earlier bets in the pile are hidden, so assume about a third of them are right.
      const prize = RACE_PAYOUT[Math.round(s.race[pile].length / 3)] ?? 1;
      for (const c of free) {
        const q = (pile === 'winner' ? win : lose).get(c) ?? 0;
        if (q > 0.4) offer({ type: 'race', pile, camel: c }, (q * prize - (1 - q)) * 0.8);
      }
    }
  }
  return best;
}

/* ---------- what each player may see ---------- */

export type PublicPlayer = Omit<Player, 'token' | 'used'>;
export type View = Omit<State, 'players' | 'race'> & {
  you: string; used: Racer[]; now: number; players: PublicPlayer[];
  race: Record<Pile, { owner: string; camel: Racer | null }[]>;
};

export function viewFor(s: State, id: string, now: number): View {
  const hide = (b: RaceBet) => ({ owner: b.owner, camel: b.owner === id || s.phase === 'over' ? b.camel : null });
  return {
    ...s, you: id, now, used: byId(s, id)?.used ?? [],
    players: s.players.map(({ token: _t, used: _u, ...p }) => p),
    race: { winner: s.race.winner.map(hide), loser: s.race.loser.map(hide) },
  };
}
