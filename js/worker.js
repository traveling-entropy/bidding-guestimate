// Runs the sampler off the main thread so the page stays responsive while you type.
import { DATA } from './data.js?v=202612110318';
import { prepare, sample, avgSeeds } from './engine.js?v=202612110318';

const model = prepare(DATA);
// the HiGHS solver (about 4 MB) is only loaded the first time averages leave too few matching boards
const GLP = { GLP_FR: 1, GLP_LO: 2, GLP_UP: 3, GLP_DB: 4, GLP_FX: 5, GLP_MIN: 1, GLP_MAX: 2 };
let highsP = null;
const loadHighs = () => (highsP = highsP || import('../vendor/highs.mjs').then(m => m.default({ locateFile: f => new URL('../vendor/' + f, import.meta.url).href })));
self.onmessage = async (e) => {
  const { id, clues, settings, seeds, more } = e.data;
  try {
    const t0 = performance.now();
    let use = seeds;
    if (more && more.avgSeeds) {
      const highs = await loadHighs();
      use = avgSeeds(model, clues, settings, GLP, highs, more.guess);
      if (!use.length) { self.postMessage({ id, ok: true, res: { quality: 'none', n: 0, exact: 0 }, ms: Math.round(performance.now() - t0) }); return; }
    }
    const opts = { ...(more || {}) }; delete opts.avgSeeds; delete opts.guess;
    const res = sample(model, clues, settings, { chains: 6, burn: 20000, steps: 60000, seeds: use, ...opts });
    self.postMessage({ id, ok: true, res, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
