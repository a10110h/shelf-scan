// Shelf tag name -> one of our products, on the phone (and the same file on the laptop for tests).
// A Safeway shelf tag prints a short, abbreviated name ("MUCNX NS C&F CAPS 20CT", "NT KRILL OIL 2000MG SOFTGELS").
// We match it against our product names (eBay titles). A name match only says "this looks like ours": it colors the
// tag with a "?" and asks for the boxes. It never restocks anything (DECISIONS #351).
(function (root) {
  'use strict';
  const STOP = new Set(['THE', 'AND', 'FOR', 'WITH', 'OF', 'PER', 'NEW', 'COUNT', 'CT', 'PACK', 'PK', 'EA', 'X', 'IN', 'TO', 'A', 'S', 'SEL', 'CARE', 'SIGNATURE', 'SELECT', 'OZ', 'FL', 'FZ', 'MG', 'ML', 'G', 'MCG', 'IU', 'LB']);
  // Common tag abbreviations -> the word on the box (only ones that a prefix/letters rule cannot find).
  const ABBR = { NT: ['NATURES'], NM: ['NATURE'], GMY: ['GUMMIES'], GMMY: ['GUMMIES'], GUMMY: ['GUMMIES'], TAB: ['TABLETS'], TABS: ['TABLETS'], CAP: ['CAPSULES', 'CAPLETS'], CAPS: ['CAPSULES', 'CAPLETS'],
    SFTGL: ['SOFTGELS'], SG: ['SOFTGELS'], LIQ: ['LIQUID'], CHWBL: ['CHEWABLE'], MULTI: ['MULTIVITAMIN'], VIT: ['VITAMIN'], XS: ['EXTRA'], ES: ['EXTRA'], MS: ['MAXIMUM'], ORIG: ['ORIGINAL'],
    W: ['WITH'], WMN: ['WOMENS', 'WOMEN'], MNS: ['MENS', 'MEN'], DEO: ['DEODORANT'], APDO: ['ANTIPERSPIRANT'], AP: ['ANTIPERSPIRANT'], BDY: ['BODY'], LOT: ['LOTION'], CLNSR: ['CLEANSER'],
    MOIST: ['MOISTURIZING', 'MOISTURIZER'], SNSTV: ['SENSITIVE'], SENS: ['SENSITIVE'], NS: ['NIGHT', 'NIGHTSHIFT'], NGT: ['NIGHT'], DAY: ['DAY', 'DAYTIME'] };
  // Words that make a different product of the same line: on our product but nowhere on the tag = probably not ours.
  const VARIANT = new Set(['DAY', 'NIGHT', 'NIGHTTIME', 'DAYTIME', 'PM', 'KIDS', 'CHILDRENS', 'CHILDREN', 'INFANTS', 'JUNIOR', 'SEVERE', 'SINUS', 'EXTRA', 'SENSITIVE', 'UNSCENTED', 'MEN', 'MENS', 'WOMEN', 'WOMENS', 'SPORT', 'CLINICAL', 'DM', 'D', 'NIGHTSHIFT', 'CHERRY', 'BERRY', 'GRAPE', 'ORANGE', 'MINT', 'LAVENDER', 'VANILLA', 'COCONUT', 'SPF']);
  // Product forms: a tag and a product with different forms (gels vs liquid, spray vs stick) are different products.
  const FORM = { LIQUIGELS: 'gel', SOFTGELS: 'gel', SOFTGEL: 'gel', LIQUID: 'liq', SYRUP: 'liq', CAPLETS: 'tab', TABLETS: 'tab', TABS: 'tab', TAB: 'tab', CAPSULES: 'cap', CAPS: 'capx', GUMMIES: 'gum', GMY: 'gum', GUMMY: 'gum', CHEWABLE: 'chew', CHWBL: 'chew', SPRAY: 'spray', STICK: 'stick', CREAM: 'cream', LOTION: 'lotion', GEL: 'gelx', POWDER: 'powder', DROPS: 'drops', BAR: 'bar', WIPES: 'wipes' };
  const forms = (ws) => new Set(ws.map((w) => FORM[w]).filter(Boolean).flatMap((f) => f === 'capx' ? ['cap', 'tab'] : f === 'gelx' ? ['gelx', 'gel'] : [f]));
  const norm = (s) => String(s || '').toUpperCase().replace(/\bLIQ(?:UID|UI)?[\s-]*GELS?\b/g, 'LIQUIGELS').replace(/'S\b/g, 'S').replace(/[’']/g, '').replace(/(\d),(\d{3})/g, '$1$2');
  const words = (s) => norm(s).split(/[^A-Z0-9]+/).filter(Boolean);
  // Numbers that tell sizes apart: 20CT, 5MG, 8 FZ, 90 CT, 2000MG -> "20", "5", "8", "90", "2000".
  const nums = (s) => new Set((norm(s).match(/\d+(?:\.\d+)?/g) || []).filter((n) => n.length <= 5));
  const letters = (w) => w.replace(/[^A-Z]/g, '');
  // Tag word t stands for product word w: same start and t's letters appear in w in order (MUCNX ~ MUCINEX, CMPLT ~ COMPLETE).
  function stands(t, w) {
    if (t === w) return 1;
    if (t.length < 3 || w.length < 3 || t[0] !== w[0]) return 0;
    if (w.startsWith(t) || t.startsWith(w)) return 0.9;
    let i = 0; for (const c of w) if (c === t[i]) i++;
    return i === t.length && t.length >= 4 ? 0.75 : i === t.length && t.length === 3 && w.length <= 7 ? 0.6 : 0;
  }
  function prep(products) {
    const out = products.map((p) => {
      const ws = words(p.n).filter((w) => !STOP.has(w) && /[A-Z]/.test(w));
      const all = words(p.n); return { fm: forms(all), p, ws: [...new Set(ws.concat(all.filter((w) => VARIANT.has(w))))], vw: [...new Set(all.filter((w) => VARIANT.has(w)))], first: ws[0] || '', nums: nums(p.n) };
    });
    // Rare words count more: a brand word shared by 3 products tells less than a flavor word in one.
    const df = {}; for (const x of out) for (const w of x.ws) df[w] = (df[w] || 0) + 1;
    for (const x of out) x.idf = Object.fromEntries(x.ws.map((w) => [w, 1 / Math.sqrt(df[w])]));
    return out;
  }
  // Returns { best, score, second, strong } or null. best = the product object; strong = sure enough to learn the tag.
  function match(tagName, prepared) {
    // Each tag word with the meanings it may stand for (CAPS = capsules or caplets); the best one counts.
    const tw = words(tagName).filter((w) => /[A-Z]/.test(w) && w.length >= 2 && (!STOP.has(w) || ABBR[w])).map((w) => [w, ...(ABBR[w] || [])].filter((x) => !STOP.has(x)));
    const tn = nums(tagName), tf = forms(words(tagName));
    if (tw.length < 1) return null;
    const scored = [];
    for (const x of prepared) {
      let s = 0, hits = 0, firstHit = false; const used = new Set();
      for (const t of tw) {
        let b = 0, bw = '';
        for (const alt of t) for (const w of x.ws) { const v = stands(alt, w); if (v > b) { b = v; bw = w; } }
        if (b) { s += b * (0.5 + x.idf[bw]); hits++; used.add(bw); if (bw === x.first) firstHit = true; }
      }
      if (!hits) continue;
      let numHit = 0, numMiss = 0; for (const n of tn) { if (x.nums.has(n)) numHit++; else numMiss++; }
      s += numHit * 0.6 - numMiss * 0.3;
      // Words on the tag that match nothing in the product: a different product (a flavor or line we don't sell).
      // A real word (4+ letters: a scent, flavor or line) costs more than a short abbreviation the reader may have mangled.
      for (const t of tw) if (!t.some((alt) => used.has(alt)) && !x.ws.some((w) => t.some((alt) => stands(alt, w)))) s -= t[0].length >= 4 ? 0.6 : 0.3;
      if (firstHit) s += 0.4;
      for (const w of x.vw) if (!used.has(w)) s -= 1.0;
      if (tf.size && x.fm.size && ![...tf].some((f) => x.fm.has(f))) s -= 1.0;
      scored.push({ x, s, hits });
    }
    if (!scored.length) return null;
    scored.sort((a, b) => b.s - a.s);
    const top = scored[0], second = scored[1] ? scored[1].s : 0;
    // Same product listed twice (a 2-pack and a 3-pack): same Safeway product number counts as one answer.
    const rival = scored.find((r) => r.x.p.pid !== top.x.p.pid); const sec = rival ? rival.s : 0;
    if (top.hits < 2 || top.s < 1.6) return { best: null, score: +top.s.toFixed(2), second: +sec.toFixed(2), near: top.x.p };
    const margin = top.s - sec;
    return { best: margin >= 0.5 ? top.x.p : null, score: +top.s.toFixed(2), second: +sec.toFixed(2), strong: margin >= 1.0 && top.hits >= 3, near: top.x.p };
  }
  const api = { prep, match, words, stands };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TagMatch = api;
})(typeof self !== 'undefined' ? self : this);
