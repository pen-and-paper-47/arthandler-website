// Hangs works of any format as one even strip. Every column is as tall as the strip: an upright photo stands alone,
// horizontal ones hang alone or in a stack, so formats never jump. All numbers are shares of the strip's height.

type Tree = number | { row: Tree[] } | { col: Tree[] };
export type Spot = { x: number; y: number; w: number; h: number };
export type Hang = { spots: Spot[]; stops: Spot[]; length: number; scale: number };
export type Work = { ratio: number; big?: boolean };

/** Space between two works. */
const G = 0.05;

/** Width of a group for a given height is a * height + b. */
const line = (tree: Tree, works: Work[]): [number, number] => {
  if (typeof tree === 'number') return [works[tree].ratio, 0];
  if ('row' in tree) { const all = tree.row.map((x) => line(x, works)); return [all.reduce((s, [a]) => s + a, 0), all.reduce((s, [, b]) => s + b, G * (all.length - 1))]; }
  const all = tree.col.map((x) => line(x, works)), a = 1 / all.reduce((s, [k]) => s + 1 / k, 0);
  return [a, a * (all.reduce((s, [k, b]) => s + b / k, 0) - G * (all.length - 1))];
};
const wide = (tree: Tree, works: Work[], h = 1) => { const [a, b] = line(tree, works); return a * h + b; };

const place = (tree: Tree, works: Work[], x: number, y: number, h: number, put: (i: number, s: Spot) => void): void => {
  const w = wide(tree, works, h);
  if (typeof tree === 'number') return put(tree, { x, y, w, h });
  for (const part of 'row' in tree ? tree.row : tree.col) {
    if ('row' in tree) { place(part, works, x, y, h, put); x += wide(part, works, h) + G; }
    else { const [a, b] = line(part, works), high = (w - b) / a; place(part, works, x, y, high, put); y += high + G; }
  }
};

type Kind = 'one' | 'up' | 'two' | 'three' | 'pair';
type Rule = { kinds: Kind[]; max: number; first: Partial<Record<Kind, number>>; per: number };
const rules = {
  /** Screens from a tablet up: big single works between stacks. */
  wide: { kinds: ['one', 'up', 'two'], max: 1.85, first: { one: 0, up: 0, two: 3 }, per: 0.25 },
  /** Phones: a column is never wider than the screen, so a horizontal work gets small ones under it. */
  tall: { kinds: ['one', 'up', 'two', 'three', 'pair'], max: 0.99, first: { up: 0, three: 0, pair: 0, two: 0.7, one: 0.6 }, per: 0.2 },
} satisfies Record<string, Rule>;

/** Tries every sequence of columns that keeps the order within a format, and takes the calmest one. */
function solve(works: Work[], rule: Rule): Tree[] {
  const of = (test: (w: Work) => boolean) => works.flatMap((w, i) => (test(w) ? [i] : []));
  // Videos and flipbooks have buttons on them, so they always take a big place.
  const big = of((w) => !!w.big), lying = of((w) => !w.big && w.ratio >= 0.95), upright = of((w) => !w.big && w.ratio < 0.95);
  const seen = new Map<string, { cost: number; columns: Tree[] }>();
  const go = (l: number, u: number, b: number, last: string, run: number, half: number, flip: number): { cost: number; columns: Tree[] } => {
    if (l === lying.length && u === upright.length && b === big.length) return { cost: half % 2 ? 0.2 : 0, columns: [] };
    const key = [l, u, b, last, run, half, flip].join();
    const known = seen.get(key);
    if (known) return known;
    let best = { cost: Infinity, columns: [] as Tree[] };
    for (const kind of rule.kinds) for (const main of kind === 'up' ? ['up'] : ['lying', 'big']) {
      const L = lying.slice(l), U = upright.slice(u), first = main === 'up' ? U.shift() : main === 'big' ? big[b] : L.shift();
      const small = kind === 'two' ? L.slice(0, 1) : kind === 'three' ? L.slice(0, 2) : kind === 'pair' ? U.slice(0, 2) : [];
      if (first === undefined || small.length < { one: 0, up: 0, two: 1, three: 2, pair: 2 }[kind]) continue;
      const row: Tree = small.length > 1 ? { row: small } : small[0];
      const tree: Tree = small.length ? { col: flip && small.length > 1 ? [row, first] : [first, row] } : first;
      const used = [first, ...small], done = l + u + b, w = wide(tree, works);
      if (!done && !used.includes(0)) continue;
      let cost = rule.per * w + 8 * Math.max(0, w - rule.max) + (done ? 0 : rule.first[kind] ?? 0);
      // small works, works far from their place in the list, the same column again and again
      cost += { one: 0, up: 0, two: 0.35, three: 0.4, pair: 0.35 }[kind];
      used.forEach((i, n) => { cost += 0.06 * Math.abs(i - (done + n)); });
      const again = last === kind ? run + 1 : 0;
      if (kind === 'one' && again) cost += 0.6;
      if (kind !== 'one' && kind !== 'up' && again > (rule.max > 1 ? 1 : 0)) cost += 0.4;
      if (kind === 'one' && half % 2) cost += 0.3;
      if (kind !== 'one' && half > 3 && rule.max > 1) cost += 0.35;
      const lay = small.filter((i) => lying.includes(i)).length + (main === 'lying' ? 1 : 0), stand = used.length - lay - (main === 'big' ? 1 : 0);
      const rest = go(l + lay, u + stand, b + (main === 'big' ? 1 : 0), kind, again, kind === 'one' ? 0 : half + 1, small.length > 1 ? 1 - flip : flip);
      if (cost + rest.cost < best.cost) best = { cost: cost + rest.cost, columns: [tree, ...rest.columns] };
    }
    seen.set(key, best);
    return best;
  };
  return go(0, 0, 0, '', 0, 0, 0).columns;
}

function hangBy(works: Work[], rule: Rule): Hang {
  const spots: Spot[] = [], stops: Spot[] = [];
  let x = 0;
  for (const column of solve(works, rule)) {
    const w = wide(column, works);
    place(column, works, x, 0, 1, (i, s) => { spots[i] = s; });
    stops.push({ x, y: 0, w, h: 1 });
    x += w + G;
  }
  const widest = Math.max(...stops.map((s) => s.w), 0.1);
  // A phone fits its widest column; a lone narrow one grows to the width of the screen.
  return { spots, stops, length: Math.max(0, x - G), scale: rule.max < 1 && (widest > rule.max || stops.length === 1) ? Math.min(1.36, rule.max / widest) : 1 };
}

export const hang = (works: Work[]) => ({ wide: hangBy(works, rules.wide), tall: hangBy(works, rules.tall) });
