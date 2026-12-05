/* DeFluff X-ray: look inside any AI reply. Rules and patterns, no AI, no server.
   It flags risk. It cannot fact-check. */
(function () {
  const FILLER_START = /^(sure|certainly|of course|absolutely|definitely|great question|good question|excellent question|happy to help|i'?d be (happy|glad) to|i hope (this|that) helps|hope (this|that) helps|let me know|feel free|please (don'?t|do not) hesitate|as an ai|i understand|thanks for (asking|reaching)|here you go|in conclusion|in summary|to summarize|overall|i'?m here to help|great|no problem|got it)\b/i;
  const LEADIN = /^(let me|let'?s|i'?ll|i will|here'?s? (is |are )?(what|how|the|a|an|my)|below (is|are)|now,? (let'?s|i))\b/i;
  const FILLER_ANY = /(let me know if|hope (this|that) helps|feel free to (ask|reach)|happy to help|i'?m here to help|don'?t hesitate)/i;
  const HEDGE_PHRASE = /(it'?s (worth|important|essential|crucial) (noting|to note|to remember|to keep in mind)|it depends|in some cases|generally speaking|it'?s (generally|usually) (best|a good idea|recommended)|you may (want|wish) to consider|it might be (worth|helpful|a good idea)|keep in mind that)/i;
  const HEDGE_WORD = /\b(might|may|could|perhaps|possibly|probably|typically|usually|often|arguably|somewhat|tend to|tends to|generally|potentially|likely|seems? to|appears? to)\b/gi;
  const SALES = /\b(game[- ]?changer|revolutionary|unlock|unleash|seamless(ly)?|powerful|cutting[- ]edge|best[- ]in[- ]class|world[- ]class|supercharge|elevate|transform(ative)?|next level|incredible|amazing|ultimate|robust|comprehensive|leverage|streamline|empower|delve|crucial|vital role|rich tapestry|ever[- ]evolving|landscape)\b/i;
  const STOP = new Set('the a an and or but if of to in on for with is are was were be been it this that these those as at by from you your we our they their i can will would should do does not no so than then there here'.split(' '));
  const VERBS = /^(install|run|open|click|create|add|set|go|use|make|check|copy|paste|type|enter|select|choose|save|download|start|stop|restart|update|upgrade|import|export|clone|build|test|deploy|configure|enable|disable|remove|delete|navigate|press|write|replace|edit|visit|sign|log|connect|define|call|pass|try|ensure|verify|follow|read|add|split|mix|stir|bake|heat|cut|wash|put|take|apply|fill|turn|plug|download|launch|commit|push|pull)\b/i;
  const AUTH = /\b(studies (show|have shown|suggest|found)|research (shows|suggests|has shown|indicates)|experts (say|agree|recommend|believe)|according to (a |the |some |recent )?(study|studies|research|experts|reports?|surveys?|scientists)|scientists (say|agree|have found)|surveys? (found|show|shows)|it is (well[- ])?(known|established)|statistics show|data shows?|it'?s (a )?(proven|well[- ]known) fact)\b/i;
  const SOURCE_NEAR = /(according to [A-Z]|source:|\(https?:|https?:\/\/|\[\d+\]|\bet al\b)/;

  const wc = s => (s.match(/\S+/g) || []).length;
  const toks = s => (s.toLowerCase().match(/[a-z0-9']+/g) || []).filter(w => !STOP.has(w));

  const DOT = '\u0001';
  const mask = t => t
    .replace(/(https?:\/\/|www\.)[^\s<>"')\]]+/gi, m => m.replace(/\./g, DOT))
    .replace(/\b(et al|e\.g|i\.e|etc|vs|Dr|Mr|Mrs|Ms)\./g, m => m.replace(/\./g, DOT))
    .replace(/(\d)\.(\d)/g, '$1' + DOT + '$2');
  const unmask = t => t.split(DOT).join('.');

  function splitSentences(prose) {
    const out = [];
    mask(prose).split(/\n+/).forEach(line => {
      const l = line.trim();
      if (!l) return;
      const parts = l.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) || [l];
      let buf = '';
      parts.forEach(p => {
        buf += p;
        if (buf.trim()) out.push(buf.trim());
        buf = '';
      });
      if (buf.trim()) out.push(buf.trim());
    });
    return out.map(unmask);
  }

  function classify(sentences) {
    const kept = [];
    return sentences.map((s, idx) => {
      const n = wc(s);
      let type = 'answer', why = '';
      const hedges = (s.match(HEDGE_WORD) || []).length;
      const t = toks(s);
      let dup = null;
      if (t.length >= 4) {
        for (const k of kept) {
          const a = new Set(t), b = new Set(k.t);
          let inter = 0; a.forEach(x => { if (b.has(x)) inter++; });
          const jac = inter / (a.size + b.size - inter);
          if (jac >= 0.6) { dup = k; break; }
        }
      }
      if (dup) { type = 'repeat'; why = 'Says almost the same thing as an earlier sentence.'; }
      else if ((LEADIN.test(s) && n <= 12) || (FILLER_START.test(s) && n <= 14) || FILLER_ANY.test(s) && n <= 16) { type = 'filler'; why = 'Polite padding, no information.'; }
      else if (HEDGE_PHRASE.test(s) || hedges >= 2) { type = 'hedge'; why = 'Softening words. The claim is not committed to.'; }
      else if (SALES.test(s)) { type = 'sales'; why = 'Selling words instead of facts.'; }
      if (type !== 'filler') kept.push({ t });
      return { text: s, type, why, words: n };
    });
  }

  function extractCode(text) {
    const code = [];
    const prose = text.replace(/```([a-zA-Z0-9+#_-]*)[ \t]*\n?([\s\S]*?)```/g, (m, lang, body) => {
      if (body.trim()) code.push({ lang: lang || '', code: body.replace(/\s+$/, '') });
      return '\n';
    });
    return { prose, code };
  }

  function extractSteps(prose) {
    const steps = [];
    prose.split(/\n/).forEach(line => {
      let m = /^\s*(\d+)[.)]\s+(.*\S)/.exec(line);
      if (m) { steps.push(m[2].replace(/\*\*/g, '')); return; }
      m = /^\s*[-*\u2022]\s+(.*\S)/.exec(line);
      if (m && VERBS.test(m[1].replace(/\*\*/g, ''))) steps.push(m[1].replace(/\*\*/g, ''));
    });
    return steps;
  }

  function urlRisk(u) {
    let url = u.replace(/[.,;:!?)\]]+$/, '');
    let host = '', path = '';
    try { const x = new URL(/^https?:/i.test(url) ? url : 'https://' + url); host = x.hostname; path = x.pathname + x.search; }
    catch (e) { return { risk: 'high', why: 'Not a valid web address.', url }; }
    const segs = path.split('/').filter(Boolean);
    if (/(^|\.)example\.(com|org|net)$/.test(host) || /\.(test|invalid|local)$/.test(host))
      return { risk: 'high', why: 'Placeholder address. Not a real source.', url };
    if (segs.length >= 3) return { risk: 'high', why: 'Deep link (' + segs.length + ' levels). AIs often invent these. Open it before you trust it.', url };
    if (segs.length >= 1 && /\.(html?|pdf|php|aspx?)$/i.test(segs[segs.length - 1]))
      return { risk: 'high', why: 'Link to one exact file. AIs often invent these. Open it before you trust it.', url };
    if (segs.length >= 1) return { risk: 'medium', why: 'Specific page. Check that it exists and says what the reply claims.', url };
    return { risk: 'low', why: 'Just a site home page. Safe to check, hard to get wrong.', url };
  }

  function findClaims(sentences) {
    const claims = [], seen = new Set();
    const add = (kind, text, sentence, risk, why) => {
      const key = kind + '|' + text;
      if (seen.has(key)) return;
      seen.add(key);
      claims.push({ kind, text, sentence, risk, why });
    };
    sentences.forEach(s => {
      const hasSource = SOURCE_NEAR.test(s);
      let m;
      const re = (rx) => new RegExp(rx.source, rx.flags.includes('g') ? rx.flags : rx.flags + 'g');
      const urls = [];
      for (const r = re(/(https?:\/\/[^\s<>"')\]]+|\bwww\.[^\s<>"')\]]+)/i); (m = r.exec(s));) {
        const ur = urlRisk(m[0]); urls.push(m[0]);
        add('Link', ur.url, s, ur.risk, ur.why);
      }
      const sNoUrl = s.replace(/https?:\/\/\S+|www\.\S+/g, ' ');
      for (const r = re(/\b\d+(\.\d+)?\s?%/); (m = r.exec(sNoUrl));)
        add('Percentage', m[0], s, hasSource ? 'medium' : 'high', hasSource ? 'A source is nearby. Check it really says this.' : 'Exact percentage with no source. AIs often make these up.');
      for (const r = re(/[$\u20ac\u00a3]\s?\d[\d,.]*(\s?(million|billion|trillion|thousand|[kKmMbB])\b)?/); (m = r.exec(sNoUrl));)
        add('Money', m[0].trim(), s, hasSource ? 'medium' : 'high', hasSource ? 'A source is nearby. Check it.' : 'Amount with no source. Prices change and AIs guess them.');
      for (const r = re(/\b\d{1,3}(,\d{3})+\b|\b\d+(\.\d+)?\s(million|billion|trillion|thousand)\b/); (m = r.exec(sNoUrl));)
        add('Big number', m[0], s, hasSource ? 'medium' : 'high', hasSource ? 'A source is nearby. Check it.' : 'Large number with no source.');
      for (const r = re(/\b(19|20)\d{2}\b/); (m = r.exec(sNoUrl));)
        add('Year / date', m[0], s, 'medium', 'Dates are a common AI mistake. Confirm the year.');
      for (const r = re(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(,\s*\d{4})?\b/); (m = r.exec(sNoUrl));)
        add('Year / date', m[0], s, 'medium', 'Exact date. Confirm it.');
      for (const r = re(/\bv?\d+\.\d+\.\d+(\.\d+)?\b/); (m = r.exec(sNoUrl));)
        add('Version', m[0], s, 'medium', 'Version numbers go out of date or get invented. Check the official release page.');
      for (const r = re(/["\u201c]([^"\u201d]{25,})["\u201d]/); (m = r.exec(sNoUrl));)
        add('Quote', '\u201c' + m[1].slice(0, 90) + (m[1].length > 90 ? '...' : '') + '\u201d', s, 'high', 'A word-for-word quote. AIs often invent quotes. Find the original.');
      for (const r = re(/\b[A-Z][a-z]+( and [A-Z][a-z]+| et al\.?)?,?\s\(?(19|20)\d{2}\)?/); (m = r.exec(sNoUrl));)
        if (/et al|and/.test(m[0]) || /\(/.test(m[0]))
          add('Citation', m[0], s, 'high', 'Author and year. AIs often invent citations. Search for the real paper.');
      if ((m = AUTH.exec(sNoUrl)))
        add('Vague authority', m[0], s, hasSource ? 'medium' : 'high', hasSource ? 'Names a source nearby. Check it.' : 'Says "experts / studies" but names none. Ask which ones.');
      for (const r = re(/\bthe (most|best|biggest|fastest|largest|safest|greatest|only)\b[^.,;:]*/i); (m = r.exec(sNoUrl));)
        add('Superlative', m[0].trim().split(/\s+/).slice(0, 7).join(' '), s, hasSource ? 'low' : 'medium', 'Claims to be number one. Needs a source.');
      for (const r = re(/\b(always|never|guaranteed|100\s?%|proven|impossible|every single|no one|everyone knows)\b/i); (m = r.exec(sNoUrl));)
        add('Absolute', m[0], s, 'low', 'Absolute words are rarely fully true. Check for exceptions.');
    });
    const order = { high: 0, medium: 1, low: 2 };
    claims.sort((a, b) => order[a.risk] - order[b.risk]);
    return claims;
  }

  function analyze(text) {
    const { prose, code } = extractCode(text || '');
    const steps = extractSteps(prose);
    const proseNoSteps = prose.split('\n').filter(l => !/^\s*\d+[.)]\s+\S/.test(l) && !(/^\s*[-*\u2022]\s+(.*\S)/.test(l) && VERBS.test(l.replace(/^\s*[-*\u2022]\s+/, '').replace(/\*\*/g, '')))).join('\n');
    const sentences = classify(splitSentences(proseNoSteps));
    const claims = findClaims(sentences.map(s => s.text).concat(steps));
    const total = sentences.reduce((a, s) => a + s.words, 0);
    const fluff = sentences.filter(s => s.type !== 'answer').reduce((a, s) => a + s.words, 0);
    const counts = { answer: 0, filler: 0, hedge: 0, repeat: 0, sales: 0 };
    sentences.forEach(s => counts[s.type]++);
    const short = sentences.filter(s => s.type === 'answer').map(s => s.text).join(' ');
    return {
      sentences, counts, claims, steps, code,
      totalWords: total, fluffWords: fluff,
      fluffPct: total ? Math.round(100 * fluff / total) : 0,
      short,
      shortWords: wc(short)
    };
  }

  window.XRay = { analyze };

  /* ---------------- UI (only runs in a browser page) ---------------- */
  if (typeof document === 'undefined') return;

  const SAMPLE = `Great question! I'd be happy to help you with that. Let me walk you through it.

Python is a powerful, game-changing language that can really unlock your career. It's worth noting that it might be helpful to start with the basics, as results may vary depending on your goals.

Studies show that 87.3% of beginners who practice daily become job-ready within 6 months. According to a 2019 survey by Smith et al. (2019), Python has been the most loved language since 2016. Python is the most popular language in the world and always will be.

Here is what to do:
1. Install Python 3.12.4 from https://www.python.org/downloads/release/python-3124/
2. Open a terminal and run the script below
3. Practice every single day

\`\`\`python
print("Hello, world!")
\`\`\`

Python is a great language to learn because it is powerful. Learning Python is great because the language is powerful.

I hope this helps! Let me know if you have any other questions, and feel free to ask anytime.`;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  async function copyText(t, btn) {
    try { await navigator.clipboard.writeText(t); }
    catch (e) {
      const ta = el('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    const old = btn.textContent; btn.textContent = 'Copied \u2713';
    setTimeout(() => { btn.textContent = old; }, 1400);
  }

  const toolSection = document.querySelector('section.tool');
  const main = document.querySelector('main');
  const hero = document.querySelector('.hero');

  // tabs
  const tabs = el('div', 'tabs');
  const tabX = el('button', 'tab active', 'AI reply X-ray'); tabX.type = 'button';
  const tabJ = el('button', 'tab', 'JSON cleaner'); tabJ.type = 'button';
  tabs.append(tabX, tabJ);
  hero.after(tabs);

  // x-ray section
  const sec = el('section', 'xray');
  sec.innerHTML = `
    <div class="xr-input pane">
      <div class="pane-head">
        <span class="pane-title">Paste any AI reply</span>
        <div class="pane-actions">
          <button id="xr-sample" class="btn ghost" type="button">Load sample</button>
          <button id="xr-clear" class="btn ghost" type="button">Clear</button>
        </div>
      </div>
      <textarea id="xr-text" spellcheck="false" placeholder="Paste a ChatGPT, Claude or Gemini answer here..."></textarea>
      <div class="xr-go"><button id="xr-run" class="btn primary" type="button"><span class="btn-label">X-ray it</span><span class="btn-arrow">\u2192</span></button></div>
    </div>
    <div id="xr-result" class="xr-result" hidden></div>`;
  tabs.after(sec);

  function show(which) {
    const x = which === 'x';
    tabX.classList.toggle('active', x); tabJ.classList.toggle('active', !x);
    sec.hidden = !x;
    toolSection.hidden = x;
  }
  tabX.addEventListener('click', () => show('x'));
  tabJ.addEventListener('click', () => show('j'));
  show('x');

  const $ = id => document.getElementById(id);
  const ta = $('xr-text'), result = $('xr-result');

  function render(r) {
    result.hidden = false;
    result.textContent = '';
    if (!r.sentences.length && !r.code.length) {
      result.append(el('div', 'xr-empty', 'Nothing to look at. Paste an AI reply first.'));
      return;
    }
    // summary cards
    const sum = el('div', 'xr-summary');
    const hi = r.claims.filter(c => c.risk === 'high').length;
    const card = (big, label, cls) => { const c = el('div', 'xr-card ' + (cls || '')); c.append(el('div', 'xr-big', big), el('div', 'xr-label', label)); return c; };
    sum.append(
      card(r.fluffPct + '%', 'of this reply is fluff (' + r.fluffWords + ' of ' + r.totalWords + ' words)', r.fluffPct >= 40 ? 'warn' : 'ok'),
      card(String(r.claims.length), 'things to check (' + hi + ' high risk)', hi ? 'bad' : 'ok'),
      card(String(r.steps.length), 'steps found', ''),
      card(String(r.code.length), 'code blocks', '')
    );
    result.append(sum);

    // 1. sentence map
    const s1 = el('div', 'xr-block');
    s1.append(el('h3', '', '1. Sentence map'));
    const leg = el('div', 'xr-legend');
    [['answer', 'Answer'], ['filler', 'Filler'], ['hedge', 'Hedge'], ['repeat', 'Repeat'], ['sales', 'Sales talk']].forEach(([k, n]) => {
      const c = el('span', 'chip t-' + k, n + ' \u00b7 ' + r.counts[k]); leg.append(c);
    });
    s1.append(leg);
    const map = el('div', 'xr-map');
    r.sentences.forEach(s => {
      const sp = el('span', 'sent t-' + s.type, s.text + ' ');
      if (s.why) sp.title = s.why;
      map.append(sp);
    });
    s1.append(map, el('p', 'xr-hint', 'Hover or tap a colored sentence to see why it was marked.'));
    result.append(s1);

    // short version
    const s2 = el('div', 'xr-block');
    const h2 = el('h3', '', 'The short version');
    s2.append(h2);
    if (r.short) {
      s2.append(el('p', 'xr-sub', r.shortWords + ' words instead of ' + r.totalWords + '. Only the answer sentences.'));
      s2.append(el('div', 'xr-short', r.short));
      const b = el('button', 'btn ghost', 'Copy short version'); b.type = 'button';
      b.addEventListener('click', () => copyText(r.short, b)); s2.append(b);
    } else s2.append(el('p', 'xr-sub', 'No plain answer sentences were found.'));
    result.append(s2);

    // 2. check list
    const s3 = el('div', 'xr-block');
    s3.append(el('h3', '', '2. Check this before you trust it'));
    s3.append(el('p', 'xr-sub', 'DeFluff cannot tell what is true. It lists what AIs tend to get wrong, so you know what to verify.'));
    if (!r.claims.length) s3.append(el('p', 'xr-ok', 'No numbers, dates, links, quotes or "studies show" claims found.'));
    r.claims.forEach(c => {
      const row = el('div', 'claim r-' + c.risk);
      const top = el('div', 'claim-top');
      top.append(el('span', 'risk r-' + c.risk, c.risk.toUpperCase()), el('span', 'kind', c.kind), el('span', 'ctext', c.text));
      row.append(top, el('div', 'cwhy', c.why));
      const ctx = el('div', 'cctx', '\u201c' + (c.sentence.length > 160 ? c.sentence.slice(0, 160) + '...' : c.sentence) + '\u201d');
      row.append(ctx);
      s3.append(row);
    });
    result.append(s3);

    // 3. do list
    const s4 = el('div', 'xr-block');
    s4.append(el('h3', '', '3. Do-list and code'));
    if (!r.steps.length && !r.code.length) s4.append(el('p', 'xr-sub', 'No steps or code blocks in this reply.'));
    if (r.steps.length) {
      const ul = el('div', 'steps');
      r.steps.forEach(st => {
        const lab = el('label', 'step'); const cb = el('input'); cb.type = 'checkbox';
        lab.append(cb, el('span', '', st)); ul.append(lab);
      });
      s4.append(ul);
    }
    r.code.forEach(cd => {
      const box = el('div', 'codebox');
      const head = el('div', 'codehead'); head.append(el('span', '', cd.lang || 'code'));
      const b = el('button', 'btn ghost', 'Copy'); b.type = 'button';
      b.addEventListener('click', () => copyText(cd.code, b)); head.append(b);
      box.append(head, el('pre', '', cd.code)); s4.append(box);
    });
    result.append(s4);
  }

  function run() {
    render(window.XRay.analyze(ta.value));
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('xr-run').addEventListener('click', run);
  $('xr-sample').addEventListener('click', () => { ta.value = SAMPLE; run(); });
  $('xr-clear').addEventListener('click', () => { ta.value = ''; result.hidden = true; result.textContent = ''; ta.focus(); });
  ta.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });

  // when the JSON tab finds no JSON, point at the X-ray tab
  const out = document.getElementById('output');
  if (out) new MutationObserver(() => {
    if (out.classList.contains('notice') && !document.getElementById('goto-xray')) {
      const b = el('button', 'btn ghost', 'Open the X-ray tab for this reply'); b.id = 'goto-xray'; b.type = 'button';
      b.style.marginTop = '14px';
      b.addEventListener('click', () => { ta.value = document.getElementById('input').value; show('x'); run(); });
      out.append(document.createElement('br'), b);
    }
  }).observe(out, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
})();
