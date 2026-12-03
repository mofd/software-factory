// Kleiner Markdown-Renderer für die Anleitungen im Dashboard.
// Er kennt nur, was die Doku unter docs/ nutzt: Überschriften, Absätze, Listen (auch verschachtelt, mit Code
// und Tabellen darin), Tabellen, Zitate, Code-Blöcke, Inline-Code, Fett, Links und nackte URLs.
// Eigener Code statt einer Bibliothek, weil der Runner ohne npm-Abhängigkeiten läuft.
// Jeder Text wird escaped. HTML in den Markdown-Dateien erscheint deshalb als Text.

export type LinkResolver = (href: string) => string | null;
export type Rendered = { html: string; title: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Anker wie bei GitHub, damit dieselben Links im Repo und im Dashboard funktionieren. */
export function slug(text: string): string {
  return text.toLowerCase().replace(/`/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
}

const plain = (s: string) => s.replace(/`([^`]*)`/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

function inline(src: string, link: LinkResolver): string {
  const codes: string[] = [];
  let s = src.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|(https?:\/\/[^\s<]*[^\s<.,;:!?)"'])/g, (m, text, href, bold, url) => {
    if (bold !== undefined) return `<strong>${bold}</strong>`;
    const target = url ?? href.replace(/&amp;/g, "&");
    const label = url ?? text;
    const resolved = /^https?:\/\//.test(target) || target.startsWith("#") ? target : link(target);
    if (!resolved) return label;
    const ext = /^https?:\/\//.test(resolved) ? ' target="_blank" rel="noopener"' : "";
    return `<a href="${esc(resolved)}"${ext}>${label}</a>`;
  });
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[Number(i)])}</code>`);
}

const indentOf = (l: string) => l.match(/^ */)![0].length;
const LIST = /^([-*]|\d+\.) +/;
const isTableSep = (l: string | undefined) => !!l && /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l.trim());
const cells = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

function blocks(lines: string[], link: LinkResolver, ids: Map<string, number>, out: { title: string }): string {
  const html: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { i++; continue; }

    const fence = t.match(/^```/);
    if (fence) {
      const ind = indentOf(line);
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) { body.push(lines[i].slice(Math.min(ind, indentOf(lines[i])))); i++; }
      i++;
      html.push(`<pre><code>${esc(body.join("\n"))}</code></pre>`);
      continue;
    }

    const h = t.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      let id = slug(plain(h[2]));
      const n = ids.get(id) ?? 0;
      ids.set(id, n + 1);
      if (n) id = `${id}-${n}`;
      if (level === 1 && !out.title) out.title = plain(h[2]);
      html.push(`<h${level} id="${esc(id)}">${inline(h[2], link)}</h${level}>`);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(t)) { html.push("<hr>"); i++; continue; }

    if (t.startsWith("|") && isTableSep(lines[i + 1])) {
      const head = cells(t);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) { rows.push(cells(lines[i])); i++; }
      html.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c, link)}</th>`).join("")}</tr></thead><tbody>${
        rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c, link)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
      continue;
    }

    if (t.startsWith(">")) {
      const body: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { body.push(lines[i].trim().replace(/^> ?/, "")); i++; }
      html.push(`<blockquote>${blocks(body, link, ids, out)}</blockquote>`);
      continue;
    }

    const lm = t.match(LIST);
    if (lm) {
      const ordered = /\d/.test(lm[1]);
      const base = indentOf(line);
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const m = cur.trim().match(LIST);
        if (!m || indentOf(cur) !== base || /\d/.test(m[1]) !== ordered) break;
        const contentIndent = base + m[0].length;
        const body = [cur.trim().slice(m[0].length)];
        i++;
        // Ein Punkt geht weiter, solange Zeilen eingerückt sind; Leerzeilen nur, wenn danach Eingerücktes folgt
        while (i < lines.length) {
          if (!lines[i].trim()) {
            let j = i;
            while (j < lines.length && !lines[j].trim()) j++;
            if (j < lines.length && indentOf(lines[j]) >= contentIndent) { while (i < j) { body.push(""); i++; } continue; }
            break;
          }
          if (indentOf(lines[i]) < contentIndent) break;
          body.push(lines[i].slice(contentIndent));
          i++;
        }
        items.push(`<li>${blocks(body, link, ids, out)}</li>`);
        while (i < lines.length && !lines[i].trim()) {
          let j = i;
          while (j < lines.length && !lines[j].trim()) j++;
          const next = lines[j]?.trim().match(LIST);
          if (next && indentOf(lines[j]) === base && /\d/.test(next[1]) === ordered) i = j; else break;
        }
      }
      const startNr = ordered ? Number(lm[1].slice(0, -1)) : 1;
      html.push(ordered ? `<ol${startNr !== 1 ? ` start="${startNr}"` : ""}>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`);
      continue;
    }

    const para: string[] = [];
    while (i < lines.length) {
      const l = lines[i].trim();
      if (!l || /^(#{1,6}\s|```|>|\|)/.test(l) || LIST.test(l) || /^(-{3,}|\*{3,})$/.test(l)) break;
      para.push(l);
      i++;
    }
    html.push(`<p>${inline(para.join(" "), link)}</p>`);
  }
  return html.join("\n");
}

export function renderMarkdown(src: string, link: LinkResolver = () => null): Rendered {
  const out = { title: "" };
  const html = blocks(src.replace(/\r\n/g, "\n").split("\n"), link, new Map(), out);
  return { html, title: out.title };
}
