# DeFluff 🧹

**Paste a messy AI reply, get clean valid JSON.** A single-page web app that strips the fluff from LLM output — prose, ```` ```json ```` fences, single quotes, trailing commas, `True`/`None`, comments, truncated objects — and hands you back JSON that actually parses.

Everything runs **entirely in your browser**. No server, no uploads, no tracking.

**Live demo:** https://aeerisoma-cmyk.github.io/defluff/

## What it fixes

- Prose before and after the JSON ("Sure! Here is your data: ...")
- ```` ```json ```` code fences
- Single-quoted strings
- Trailing commas
- Python/JS literals: `True`, `False`, `None`, `NaN`, `undefined`
- `//` and `/* */` comments
- Unquoted keys
- Replies cut off mid-object (closes what was left open)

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
| `defluff.js` | The repair engine (browser port of the Python `ai_toolkit.defluff`) |
| `app.js` | UI wiring: run, copy, sample, compact mode |
| `index.html`, `style.css` | The page |

## Python version

DeFluff started life as a Python CLI in
[ai-dev-toolkit](https://github.com/aeerisoma-cmyk/ai-dev-toolkit):

```bash
python -m ai_toolkit.defluff reply.txt
cat reply.txt | python -m ai_toolkit.defluff - --compact
```

This repo is its standalone web interface.

## License

MIT
