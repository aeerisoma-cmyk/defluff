/* DeFluff: pull valid JSON out of messy LLM output. Browser port of
   ai_toolkit/defluff.py (https://github.com/aeerisoma-cmyk/ai-dev-toolkit). */

const FENCE = /```(?:json|JSON)?\s*\n?([\s\S]*?)```/;

function extract(text) {
  const m = FENCE.exec(text);
  if (m && m[1].trim()) text = m[1];
  const starts = [text.indexOf("{"), text.indexOf("[")].filter(i => i !== -1);
  if (!starts.length) throw new Error("no JSON object or array found");
  return text.slice(Math.min(...starts));
}

function stripComments(s) {
  let out = [], i = 0, q = null;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    if (q) {
      out.push(c);
      if (c === "\\" && i + 1 < n) { out.push(s[i + 1]); i++; }
      else if (c === q) q = null;
    } else if (c === '"' || c === "'") {
      q = c; out.push(c);
    } else if (s.startsWith("//", i)) {
      while (i < n && s[i] !== "\n") i++;
      continue;
    } else if (s.startsWith("/*", i)) {
      const j = s.indexOf("*/", i + 2);
      i = j === -1 ? n : j + 2;
      continue;
    } else out.push(c);
    i++;
  }
  return out.join("");
}

function dropComma(out) {
  let k = out.length - 1;
  while (k >= 0 && /\s/.test(out[k])) k--;
  if (k >= 0 && out[k] === ",") out.splice(k, 1);
}

function fixTokens(s) {
  let out = [], stack = [], i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '"' || c === "'") {
      const q = c;
      let j = i + 1, buf = [];
      while (j < n && s[j] !== q) {
        if (s[j] === "\\" && j + 1 < n) {
          const nxt = s[j + 1];
          buf.push(nxt === "'" ? "'" : s.slice(j, j + 2));
          j += 2;
          continue;
        }
        buf.push(s[j] === '"' ? '\\"' : s[j]);
        j++;
      }
      const raw = buf.join("").replace(/\n/g, "\\n");
      out.push('"' + raw + '"');
      i = j + 1;
      continue;
    }
    if (c === "{" || c === "[") {
      stack.push(c === "{" ? "}" : "]");
    } else if (c === "}" || c === "]") {
      dropComma(out);
      if (stack.length) stack.pop();
    } else if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(s[j])) j++;
      let word = s.slice(i, j);
      word = ({ True: "true", False: "false", None: "null", undefined: "null", NaN: "null" })[word] || word;
      const rest = s.slice(j).replace(/^\s+/, "");
      if (!["true", "false", "null"].includes(word) && rest[0] === ":") word = '"' + word + '"';
      out.push(word);
      i = j;
      continue;
    }
    out.push(c);
    i++;
    if (!stack.length && (c === "}" || c === "]")) break;
  }
  dropComma(out);
  let text = out.join("").replace(/\s+$/, "");
  text = text.replace(/,\s*"[^"]*"\s*:?\s*$/, "");
  text = text.replace(/\{\s*"[^"]*"\s*:?\s*$/, "{");
  text = text.replace(/\s+$/, "").replace(/,+$/, "");
  return text + stack.reverse().join("");
}

function repair(text) {
  const candidate = extract(text);
  try { return JSON.parse(candidate); } catch (e) { /* keep going */ }
  const fixed = fixTokens(stripComments(candidate));
  try { return JSON.parse(fixed); } catch (e) {
    throw new Error("could not repair JSON: " + e.message);
  }
}

window.DeFluff = { repair };
