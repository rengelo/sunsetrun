// A computer player for the tests. It drives with the game's own code and
// returns the same tape that the game would send.
import { build } from '../engine.mjs';

const source = build().replace(/\nexport const print/, '\nconst print').replace(/\nexport \{.*\};\n$/, '\n');
export const game = new Function(source + `;return {prepareRace,advance,failed,applyShift,tapeInput,tapeShift,closeTape,step64,curvature,pace,clamp,car,rivals,stats,rivalPool,resale,firstCar};`)();

export function drive({ seed, course, you, car, stake = 0, r: rivalID, assist = false }) {
  const g = game, r = g.prepareRace({ seed, course, you: structuredClone(you), entry: [g.rivals[rivalID][0], structuredClone(car), stake, g.rivals[rivalID][3]], assist });
  r.event = {};
  for (let i = 0; i < 20000 && !r.finish && !g.failed(r.you); i++) {
    const d = r.you;
    if (r.neutral && r.time >= .1) { g.applyShift(r, 1, 1); g.tapeShift(r, 1, 1); }
    // Stay beside the rival in a lane, so the cars never touch on the strip.
    const need = course ? g.curvature(d.s + d.v * .36) * d.v ** 2 : 0, limit = course ? g.pace(d, .88, .65) : 100;
    const lane = course ? 0 : Math.sign(d.x) * 2.3;
    const k = { gas: r.time < 0 ? .4 : d.v < limit ? 1 : 0, brake: d.v > limit + 1 ? 1 : 0, hand: 0,
      steer: (.75 * need + (lane - d.x) * 2.1 - d.vy * 2) / (d.spec.grip * 9.81) - d.angle * 1.5 };
    for (const pedal in k) k[pedal] = g.step64(k[pedal]);
    g.tapeInput(r, k); g.advance(r, 1 / 120, k); r.tick++;
  }
  const f = r.finish;
  return { win: !!f?.win, police: !!f?.police, cs: f?.time > 0 ? Math.round(f.time * 100) : undefined, ticks: r.tick, tape: structuredClone(g.closeTape(r)) };
}
