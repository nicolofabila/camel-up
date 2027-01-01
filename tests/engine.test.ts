import { describe, expect, it } from 'vitest';
import * as g from '../lib/engine';

const board = (o: Record<number, g.Camel[]>): g.Board => Array.from({ length: g.FINISH + 1 }, (_, i) => o[i] ?? []);
function seeded(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; }
function room(n = 2) {
  const s = g.createRoom('TEST', 'p0', 't0', 'Player0', 0);
  for (let i = 1; i < n; i++) g.joinRoom(s, `p${i}`, `t${i}`, `Player${i}`);
  g.act(s, 'p0', { type: 'start' }, 0, seeded(1));
  s.turn = 0;
  return s;
}

describe('movement', () => {
  it('carries riders and lands on top', () => {
    const m = g.moveCamel(board({ 3: ['red', 'blue', 'green'], 5: ['pink'] }), 'blue', 2, []);
    expect(m.board[3]).toEqual(['red']);
    expect(m.board[5]).toEqual(['pink', 'blue', 'green']);
  });
  it('walks sleepers backwards with riders', () => {
    const m = g.moveCamel(board({ 9: ['white', 'red'] }), 'white', 2, []);
    expect(m.board[7]).toEqual(['white', 'red']);
  });
  it('drops riders on space 1 when a sleeper crosses the line', () => {
    const m = g.moveCamel(board({ 2: ['black', 'red', 'white'], 1: ['blue'] }), 'black', 3, []);
    expect(m.board[1]).toEqual(['blue', 'red']);
    expect(m.board[17]).toEqual(['black', 'white']);
  });
  it('pushes ahead onto, and back under, a stack', () => {
    const b = board({ 3: ['red'], 6: ['blue'], 4: ['pink'] });
    expect(g.moveCamel(b, 'red', 2, [{ space: 5, dir: 1, owner: 'x' }]).board[6]).toEqual(['blue', 'red']);
    expect(g.moveCamel(b, 'red', 2, [{ space: 5, dir: -1, owner: 'x' }]).board[4]).toEqual(['red', 'pink']);
  });
  it('slides a stack back under what it left behind', () => {
    const m = g.moveCamel(board({ 4: ['red', 'blue'] }), 'blue', 1, [{ space: 5, dir: -1, owner: 'x' }]);
    expect(m.board[4]).toEqual(['blue', 'red']);
  });
  it('finishes past the line and ranks by space then height', () => {
    const m = g.moveCamel(board({ 17: ['red', 'blue'], 18: ['pink'], 2: ['green', 'yellow'] }), 'red', 2, []);
    expect(m.finished).toBe(true);
    expect(g.ranking(m.board)).toEqual(['blue', 'red', 'pink', 'yellow', 'green']);
  });
});

describe('turns and bets', () => {
  it('rejects playing out of turn', () => {
    expect(() => g.act(room(), 'p1', { type: 'roll' }, 0, seeded(2))).toThrow('not your turn');
  });
  it('hands out leg bets 5, 3, 2, 2 then none', () => {
    const s = room();
    for (const v of [5, 3, 2, 2]) {
      expect(g.nextTicket(s.tickets, 'red')).toBe(v);
      g.act(s, s.players[s.turn].id, { type: 'leg', camel: 'red' }, 0, seeded(3));
    }
    expect(() => g.act(s, 'p0', { type: 'leg', camel: 'red' }, 0, seeded(3))).toThrow('No bets left');
  });
  it('uses each camel once per player for race bets', () => {
    const s = room();
    g.act(s, 'p0', { type: 'race', camel: 'red', pile: 'winner' }, 0, seeded(3));
    s.turn = 0;
    expect(() => g.act(s, 'p0', { type: 'race', camel: 'red', pile: 'loser' }, 0, seeded(3))).toThrow('already used');
  });
  it('limits tiles to free spaces away from other tiles', () => {
    const b = board({ 4: ['red'] });
    const ok = g.tileSpaces(b, [{ space: 8, dir: 1, owner: 'x' }], 'me');
    for (const bad of [1, 4, 7, 8, 9]) expect(ok).not.toContain(bad);
    expect(g.tileSpaces(b, [{ space: 8, dir: 1, owner: 'me' }], 'me')).toContain(9);
  });
  it('ends the leg after five rolls; the next player along starts', () => {
    const s = room(3);
    s.board = board({ 1: ['red', 'blue', 'yellow', 'green', 'pink'], 16: ['white', 'black'] });
    for (let i = 0; i < 5; i++) g.act(s, s.players[s.turn].id, { type: 'roll' }, 0, seeded(i));
    expect(s.phase).toBe('summary');
    expect(new Set(s.dice.map((d) => (g.isSleeper(d.camel) ? 'z' : d.camel))).size).toBe(5);
    for (const p of s.players) g.act(s, p.id, { type: 'ready' }, 1, seeded(1));
    expect([s.phase, s.leg, s.turn, s.dice.length]).toEqual(['play', 2, 5 % 3, 0]);
  });
  it('pays leg and race bets', () => {
    const s = room(2);
    s.board = board({ 18: ['red', 'blue', 'yellow', 'green', 'pink'], 3: ['white', 'black'] });
    s.dice = [{ camel: 'white', n: 1 }, { camel: 'blue', n: 1 }, { camel: 'yellow', n: 1 }, { camel: 'green', n: 1 }];
    s.tickets = [{ owner: 'p1', camel: 'pink', value: 5 }, { owner: 'p1', camel: 'green', value: 5 }, { owner: 'p1', camel: 'red', value: 5 }];
    s.race.winner = [{ owner: 'p0', camel: 'red' }, { owner: 'p1', camel: 'pink' }, { owner: 'p0', camel: 'pink' }];
    s.race.loser = [{ owner: 'p1', camel: 'red' }];
    for (const p of s.players) p.coins = 10;
    // Red or pink is left to roll; either one finishes with pink on top.
    g.act(s, 'p0', { type: 'roll' }, 0, seeded(5));
    expect(s.phase).toBe('over');
    expect(s.final!.piles.winner.map((b) => b.won)).toEqual([-1, 8, 5]);
    expect(s.players.map((p) => p.coins)).toEqual([10 + 1 - 1 + 5, 10 + 5 + s.summary!.rows.find((r) => r.id === 'p1')!.tickets[1].won - 1 + 8 + 8]);
  });
});

describe('reactions', () => {
  it('passes on known reactions, one at a time, and keeps the last twenty', () => {
    const s = room(3);
    g.act(s, 'p2', { type: 'react', emote: 'laugh' }, 1000, seeded(1));
    expect(s.reacts[0]).toMatchObject({ id: 1, who: 'p2', emote: 'laugh' });
    expect(() => g.act(s, 'p2', { type: 'react', emote: 'groan' }, 1200, seeded(1))).toThrow('One reaction');
    expect(() => g.act(s, 'p1', { type: 'react', emote: 'toString' as never }, 1200, seeded(1))).toThrow('Unknown');
    for (let i = 0; i < 30; i++) g.act(s, 'p1', { type: 'react', emote: 'cry' }, 2000 + i * 1000, seeded(1));
    expect([s.reacts.length, s.reacts.at(-1)!.id]).toEqual([20, 31]);
  });
  it('works in a room opened before reactions existed', () => {
    const s = room(2);
    delete (s as Partial<g.State>).reacts;
    g.act(s, 'p0', { type: 'react', emote: 'love' }, 0, seeded(1));
    expect(s.reacts.length).toBe(1);
  });
});

describe('chat', () => {
  it('works in any phase, tidies text, slows spam and never touches the turn', () => {
    const s = room(3);
    const before = [s.turn, s.turnAt];
    g.act(s, 'p2', { type: 'chat', text: '  hi\n\u202Ethere  ' }, 1000, seeded(1));
    expect(s.chat[0]).toMatchObject({ who: 'p2', text: 'hi there' });
    expect([s.turn, s.turnAt]).toEqual(before);
    expect(() => g.act(s, 'p2', { type: 'chat', text: 'again' }, 1200, seeded(1))).toThrow('One message');
    expect(() => g.act(s, 'p1', { type: 'chat', text: '   ' }, 1200, seeded(1))).toThrow('Write a message');
    expect(() => g.act(s, 'p1', { type: 'chat', text: 5 as never }, 1200, seeded(1))).toThrow('Write a message');
    s.phase = 'over';
    for (let i = 0; i < 60; i++) g.act(s, 'p1', { type: 'chat', text: 'x'.repeat(200) }, 2000 + i * 1000, seeded(1));
    expect(s.chat.length).toBe(40);
    expect(s.chat.at(-1)!.text.length).toBe(g.CHAT_MAX);
    expect(s.chat.at(-1)!.id).toBe(61);
  });
});

describe('odds', () => {
  it('adds up, and is certain when the leader cannot be caught', () => {
    const s = room(3);
    s.board = board({ 9: ['blue'], 5: ['pink', 'green'], 1: ['yellow'], 2: ['red'], 15: ['white', 'black'] });
    s.dice = (['blue', 'yellow', 'green', 'pink'] as const).map((camel) => ({ camel, n: 1 }));
    const o = g.oddsFor(s, [], seeded(3));
    const sum = (k: 'first' | 'second' | 'win' | 'lose') => Object.values(o).reduce((a, q) => a + q[k], 0);
    for (const k of ['first', 'second', 'win', 'lose'] as const) expect(sum(k)).toBeCloseTo(1);
    expect(o.blue.first).toBeCloseTo(1);
    expect(o.blue.win).toBeGreaterThan(o.yellow.win);
  });
});

describe('partners', () => {
  it('needs four players, one partner each per leg', () => {
    expect(() => g.act(room(3), 'p0', { type: 'team', id: 'p1' }, 0, seeded(1))).toThrow('cannot team up');
    const s = room(4);
    g.act(s, 'p0', { type: 'team', id: 'p1' }, 0, seeded(1));
    expect(s.turn).toBe(1);
    expect(() => g.act(s, 'p1', { type: 'team', id: 'p2' }, 0, seeded(1))).toThrow('cannot team up');
    g.act(s, 'p1', { type: 'roll' }, 0, seeded(1));
    expect(() => g.act(s, 'p2', { type: 'team', id: 'p2' }, 0, seeded(1))).toThrow('cannot team up');
    expect(() => g.act(s, 'p2', { type: 'team', id: 'p0' }, 0, seeded(1))).toThrow('cannot team up');
    g.act(s, 'p2', { type: 'team', id: 'p3' }, 0, seeded(1));
  });
  it('shares only the best winning bet, then resets', () => {
    const s = room(4);
    s.board = board({ 9: ['pink', 'green', 'yellow', 'blue'], 4: ['red'], 2: ['white', 'black'] });
    s.dice = (['blue', 'yellow', 'green', 'pink'] as const).map((camel) => ({ camel, n: 1 }));
    s.teams = [['p0', 'p1']];
    s.tickets = [{ owner: 'p0', camel: 'blue', value: 5 }, { owner: 'p0', camel: 'yellow', value: 5 }, { owner: 'p1', camel: 'pink', value: 5 }];
    for (const p of s.players) p.coins = 10;
    // Whatever rolls last starts behind the leaders and stays there.
    g.act(s, 'p0', { type: 'roll' }, 0, seeded(5));
    const row = (id: string) => s.summary!.rows.find((r) => r.id === id)!;
    expect([row('p0').bonus, row('p0').coins]).toEqual([0, 10 + 1 + 5 + 1]);
    expect([row('p1').bonus, row('p1').coins]).toEqual([5, 10 - 1 + 5]);
    for (const p of s.players) g.act(s, p.id, { type: 'ready' }, 1, seeded(1));
    expect(s.teams).toEqual([]);
  });
});

describe('rooms', () => {
  it('hides tokens and other players race bets', () => {
    const s = room();
    g.act(s, 'p0', { type: 'race', camel: 'red', pile: 'winner' }, 0, seeded(3));
    const other = JSON.stringify(g.viewFor(s, 'p1', 0).race);
    expect(other).not.toContain('red');
    const all = JSON.stringify(g.viewFor(s, 'p1', 0));
    expect(all).not.toContain('"t0"'); expect(all).not.toContain('token');
    expect(g.viewFor(s, 'p1', 0).players[0]).not.toHaveProperty('used');
    expect(g.viewFor(s, 'p0', 0).race.winner[0].camel).toBe('red');
  });
  it('caps at nine with unique tags', () => {
    const s = g.createRoom('TEST', 'a', 'a', 'Annabel', 0);
    for (let i = 1; i < 9; i++) g.joinRoom(s, 'q' + i, 'x', 'Anna' + i);
    expect(new Set(s.players.map((p) => p.tag)).size).toBe(9);
    expect(new Set(s.players.map((p) => p.face)).size).toBe(9);
    expect(() => g.joinRoom(s, 'z', 'z', 'Zed')).toThrow('full');
  });
  it('passes the host on and lets a bot take over', () => {
    const s = room();
    g.act(s, 'p0', { type: 'leave' }, 0, seeded(1));
    expect([s.host, s.players[0].bot]).toEqual(['p1', 'easy']);
  });
  it('lets only the host kick, and gives a kicked seat to a bot', () => {
    const s = room(3);
    expect(() => g.act(s, 'p1', { type: 'remove', id: 'p2' }, 0, seeded(1))).toThrow('Only the host');
    g.act(s, 'p0', { type: 'remove', id: 'p2' }, 0, seeded(1));
    expect([s.players.length, s.players[2].bot, s.players[2].token]).toEqual([3, 'easy', '']);
    expect(s.log.at(-1)).toMatchObject({ who: 'p2', text: 'was kicked' });
  });
  it('does not hold up the next leg when the last unready player is kicked', () => {
    const s = room(2);
    s.phase = 'summary'; s.players[0].ready = true;
    g.act(s, 'p0', { type: 'remove', id: 'p1' }, 5, seeded(1));
    expect([s.phase, s.leg]).toEqual(['play', 2]);
  });
  it('rolls for a player whose timer runs out', () => {
    const s = room();
    expect(g.tick(s, 20_000, seeded(1))).toBe(false);
    expect(g.tick(s, 32_000, seeded(1))).toBe(true);
    expect(s.dice.length).toBe(1);
  });
});

it('plays 60 full bot races without breaking', () => {
  let hard = 0, easy = 0;
  for (let k = 0; k < 60; k++) {
    const rng = seeded(k + 10);
    const s = g.createRoom('TEST', 'p0', 't', 'Host', 0);
    for (let i = 0; i < 8; i++) g.act(s, 'p0', { type: 'addBot', level: i % 2 ? 'hard' : 'easy' }, 0, rng);
    s.players[0].bot = 'easy';
    g.act(s, 'p0', { type: 'start' }, 0, rng);
    let now = 0;
    for (let i = 0; i < 5000 && s.phase !== 'over'; i++) {
      now += 31_000; g.tick(s, now, rng);
      expect(s.board.flat().sort()).toEqual([...g.RACERS, ...g.SLEEPERS].sort());
      expect(s.players.every((p) => p.coins >= 0)).toBe(true);
    }
    expect(s.phase).toBe('over');
    for (const p of s.players) if (p.bot === 'hard') hard += p.coins / 4; else easy += p.coins / 5;
  }
  console.log('average coins, hard vs easy bots:', (hard / 60).toFixed(1), (easy / 60).toFixed(1));
  expect(hard).toBeGreaterThan(easy);
}, 60_000);
