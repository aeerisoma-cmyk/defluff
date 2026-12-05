# DeFluff 🧹

**An X-ray for AI replies.** Paste any ChatGPT, Claude or Gemini answer and DeFluff shows you what is really inside it. It also cleans broken JSON.

Everything runs **entirely in your browser**. No server, no uploads, no tracking.

**Live demo:** https://aeerisoma-cmyk.github.io/defluff/

## AI reply X-ray

- **Fluff score.** Every sentence is marked Answer, Filler ("Great question!"), Hedge ("it's worth noting that it might..."), Repeat or Sales talk. You see "67% of this reply is fluff" and get a one-click **short version** with only the answer sentences.
- **Check this before you trust it.** Lists what AIs tend to make up, each tagged HIGH, MEDIUM or LOW: percentages, money, big numbers, years and dates, version numbers, word-for-word quotes, citations like "Smith et al. (2019)", "studies show" with no source, links (deep links and links to one exact file are flagged high), superlatives and absolutes.
- **Do-list and code.** Numbered steps become a checklist. Code blocks get their own copy box.

**Honest limit:** this uses rules and patterns, not an AI. It cannot tell you what is true. It tells you what to verify, and it will sometimes mislabel a sentence.

## JSON cleaner

Second tab. Fixes prose around the JSON, ```` ```json ```` fences, single quotes, trailing commas, `True`/`None`/`NaN`/`undefined`, `//` and `/* */` comments, unquoted keys, and replies cut off mid-object. If the text has no JSON in it, it says so and offers the X-ray tab.

## Run it locally

No build step. Clone and open `index.html`:

```bash
git clone https://github.com/aeerisoma-cmyk/defluff.git
cd defluff
open index.html        # or just double-click it
```

## Files

| File | What it does |
| --- | --- |
| `xray.js`, `xray.css` | The X-ray engine and its page (tabs, sentence map, check list) |
| `defluff.js` | The JSON repair engine (browser port of the Python `ai_toolkit.defluff`) |
| `app.js` | JSON tab wiring: run, copy, sample, compact mode |
| `index.html`, `style.css` | The page |

## Python version

The JSON cleaner started as a Python CLI in
[ai-dev-toolkit](https://github.com/aeerisoma-cmyk/ai-dev-toolkit):

```bash
python -m ai_toolkit.defluff reply.txt
cat reply.txt | python -m ai_toolkit.defluff - --compact
```

This repo is its standalone web interface, now with the X-ray.

## License

MIT
