// ==================================================================
// The three characters, in order. Each one reads its own file in the
// "content" folder. Set ready: true once a character's file exists.
// ==================================================================
const CHARACTERS = [
  { id: "denise", label: "Denise Cody", file: "content/denise-cody.txt", ready: true },
  { id: "les", label: "Les K. Wright", file: "content/les-wright.txt", ready: true },
  { id: "andrea", label: "Andrea Stoeckel", file: "content/andrea-stoeckel.txt", ready: true, divider: "down" },
];

// Positions and sizes on the 1440px Figma grid.
const SIZES = { small: 570, medium: 667, large: 750, wide: 1040 };
const OUTER_LEFT = 100, OUTER_RIGHT = 1340, INNER_LEFT = 300, INNER_RIGHT = 1140;

function placement(position, size) {
  const w = SIZES[size] || parseFloat(size) || SIZES.large;   // a number = exact width in Figma px
  switch (position) {
    case "full": return { w: OUTER_RIGHT - OUTER_LEFT, x: OUTER_LEFT };
    case "right": return { w, x: OUTER_RIGHT - w };
    case "inner-left": return { w, x: INNER_LEFT };
    case "inner-right": return { w, x: INNER_RIGHT - w };
    case "center": return { w, x: (1440 - w) / 2 };
    default: return { w, x: OUTER_LEFT }; // left
  }
}

// ---------- Read a content file ----------

function parseContent(raw) {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n").filter((l) => !/^\s*#/.test(l));
  const blocks = lines.join("\n").split(/^\s*---\s*$/m);
  let title = "";
  const items = [];

  for (const block of blocks) {
    const text = block.trim();
    if (!text) continue;

    const toParagraphs = (s) => s.split(/\n\s*\n/).map((p) => p.trim().replace(/\s*\n\s*/g, " ")).filter(Boolean);

    const textMatch = text.match(/^text:\s*([\s\S]*)$/);
    if (textMatch) {
      items.push({ type: "text", paragraphs: toParagraphs(textMatch[1]) });
      continue;
    }

    // "quote:" (optional "quote-right:") followed by the quote on the next lines.
    const quoteMatch = text.match(/^quote(-right)?:\s*([\s\S]*)$/);
    if (quoteMatch) {
      const spaceLine = quoteMatch[2].match(/^space-before:\s*(\d+)\s*\n/);
      const body = spaceLine ? quoteMatch[2].slice(spaceLine[0].length) : quoteMatch[2];
      items.push({ type: "quote", right: !!quoteMatch[1], text: body.trim().replace(/\s*\n\s*/g, " "), "space-before": spaceLine ? spaceLine[1] : undefined });
      continue;
    }

    // "intro: Name" on the first line, then the opening text.
    const introMatch = text.match(/^intro:[ \t]*(.*)\n([\s\S]*)$/);
    if (introMatch) {
      const sp = introMatch[2].match(/^space-before:\s*(\d+)\s*\n/);
      const body = sp ? introMatch[2].slice(sp[0].length) : introMatch[2];
      items.push({ type: "intro", name: introMatch[1].trim(), paragraphs: toParagraphs(body), "space-before": sp ? sp[1] : undefined });
      continue;
    }

    const fields = { layers: [] };
    for (const line of text.split("\n")) {
      const m = line.match(/^\s*([a-z-]+):\s*(.*)$/i);
      if (!m) continue;
      const key = m[1].toLowerCase(), value = m[2].trim();
      if (key === "layer") fields.layers.push(parseLayer(value));
      else fields[key] = value;
    }
    if ("collage" in fields) { items.push({ type: "collage", ...fields }); continue; }
    if (fields.title && !fields.photo) { title = fields.title; continue; }
    if (fields.photo) items.push({ type: "photo", ...fields });
  }
  return { title, items };
}

// "file.jpg | x 100 | y 0 | w 570 | h 380 | rotate 3 | alt Some text"
function parseLayer(value) {
  const [file, ...parts] = value.split("|").map((s) => s.trim());
  const layer = { file, x: 0, y: 0, w: 0, h: 0, rotate: 0, alt: "" };
  for (const part of parts) {
    const m = part.match(/^([a-z]+)\s+(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    layer[key] = key === "alt" ? m[2] : parseFloat(m[2]) || 0;
  }
  return layer;
}

// ---------- Build the page ----------

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "style") Object.assign(node.style, v);
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) node.append(c);
  return node;
}

function renderPhoto(item) {
  const position = (item.position || "left").toLowerCase();
  const { w, x } = placement(position, (item.size || "").toLowerCase());
  const img = el("img", { src: "images/" + item.photo, alt: item.alt || "", decoding: "async" });
  const fig = el("figure", { class: "photo is-" + position + (position === "full" ? " is-full" : "") }, [img]);
  fig.style.setProperty("--w", w);
  fig.style.setProperty("--x", x);
  img.addEventListener("load", () => {
    if (img.naturalHeight > img.naturalWidth) fig.classList.add("is-portrait");
  });
  if (item.caption) {
    const cap = el("figcaption", {}, item.caption);
    // Optional: caption placed independently of the photo (Figma px on the 1440 grid).
    if (item["caption-x"] || item["caption-width"]) {
      const cx = parseFloat(item["caption-x"]) || x;
      const cw = parseFloat(item["caption-width"]) || w;
      cap.style.marginLeft = ((cx - x) / w) * 100 + "%";
      cap.style.width = (cw / w) * 100 + "%";
      cap.style.textAlign = "left";
    }
    if (item["caption-align"]) cap.style.textAlign = item["caption-align"];
    fig.append(cap);
  }
  return fig;
}

// Inline markup in story text:  **words** = medium weight,  [[Name]] = the name in the display face.
function inline(text) {
  const out = [];
  const re = /\*\*(.+?)\*\*|\[\[(.+?)\]\]/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? el("strong", { class: "said" }, m[1]) : el("span", { class: "lead" }, m[2]));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function renderText(item) {
  return el("div", { class: "text" }, item.paragraphs.map((p) => el("p", {}, inline(p))));
}

function renderQuote(item) {
  return el("blockquote", { class: "pull-quote" + (item.right ? " is-right" : "") }, el("p", {}, item.text));
}

// Opening text of a story: the person's name set large at the start of the first paragraph.
function renderIntro(item) {
  const marked = item.paragraphs.some((p) => p.includes("[["));
  const paras = marked ? item.paragraphs : ["[[" + item.name + "]] " + (item.paragraphs[0] || ""), ...item.paragraphs.slice(1)];
  return el("div", { class: "text intro" }, paras.map((p) => el("p", {}, inline(p))));
}

// Overlapping photos, positioned exactly as in Figma (percentages of the 1440 frame).
function renderCollage(item) {
  const height = parseFloat(item.height) || 600;
  const stage = el("div", { class: "collage-stage" });
  stage.style.setProperty("--h", height);
  for (const layer of item.layers) {
    const img = el("img", { src: "images/" + layer.file, alt: layer.alt, decoding: "async" });
    Object.assign(img.style, {
      left: (layer.x / 1440) * 100 + "%",
      top: (layer.y / height) * 100 + "%",
      width: (layer.w / 1440) * 100 + "%",
      height: (layer.h / height) * 100 + "%",
      transform: layer.rotate ? `rotate(${layer.rotate}deg)` : "",
    });
    stage.append(img);
  }
  const fig = el("figure", { class: "collage" }, [stage]);
  if (item.caption) {
    const cap = el("figcaption", {}, item.caption);
    cap.style.setProperty("--x", parseFloat(item["caption-x"]) || 100);
    cap.style.setProperty("--w", parseFloat(item["caption-width"]) || 750);
    cap.style.textAlign = item["caption-align"] === "center" ? "center" : "left";
    if (item["caption-position"] === "top") { cap.classList.add("is-above"); fig.prepend(cap); }
    else fig.append(cap);
  }
  return fig;
}

function renderItem(item) {
  const render = { text: renderText, intro: renderIntro, quote: renderQuote, collage: renderCollage, photo: renderPhoto }[item.type];
  const node = render(item);
  const space = parseFloat(item["space-before"]);
  if (!Number.isNaN(space)) node.style.setProperty("--space-before", space);
  return node;
}

async function renderChapter(character, container) {
  if (container.querySelector(".chapter")) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "divider");
    svg.setAttribute("viewBox", "0 0 1240 108.5");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const line = document.createElementNS(ns, "line");
    // The line above each story: "up" rises left to right (+5°), "down" falls left to right (-5°).
    const ends = character.divider === "down" ? { x1: 0, y1: 0, x2: 1240, y2: 108.5 } : { x1: 0, y1: 108.5, x2: 1240, y2: 0 };
    for (const [k, v] of Object.entries(ends)) line.setAttribute(k, v);
    svg.append(line);
    container.append(svg);
  }
  const section = el("section", { class: "chapter", id: character.id, "aria-labelledby": character.id + "-title" });
  const heading = el("h2", { class: "chapter-title", id: character.id + "-title" }, character.label);
  section.append(heading);
  container.append(section);

  if (!character.ready) {
    section.append(el("p", { class: "coming-soon" }, character.label + " is coming soon."));
    return;
  }

  try {
    const res = await fetch(character.file);
    if (!res.ok) throw new Error(res.status + " " + res.statusText);
    const { title, items } = parseContent(await res.text());
    if (title) heading.textContent = title;
    for (const item of items) section.append(renderItem(item));
  } catch (err) {
    section.append(el("p", { class: "load-error" },
      "Couldn't load " + character.file + ". If you opened index.html straight from your computer, " +
      "start a local preview server instead (see README.txt)."));
  }
}

function buildMenu() {
  const list = document.querySelector(".topbar ul");
  for (const c of CHARACTERS) {
    const first = c.label.split(" ")[0];
    list.append(el("li", {}, el("a", { href: "#" + c.id, "data-target": c.id, "data-label": first }, first)));
  }
  const about = document.querySelector("dialog.about");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const closeAbout = () => {
    if (!about.open || about.classList.contains("is-closing")) return;
    if (reduced) return about.close();
    about.classList.add("is-closing");
    about.addEventListener("animationend", () => { about.classList.remove("is-closing"); about.close(); }, { once: true });
  };
  document.querySelector(".about-open").addEventListener("click", () => { about.showModal(); about.scrollTop = 0; });
  document.querySelector(".about-close").addEventListener("click", closeAbout);
  about.addEventListener("click", (e) => { if (e.target === about) closeAbout(); }); // click outside the panel
  about.addEventListener("cancel", (e) => { e.preventDefault(); closeAbout(); });  // Esc key
}

function watchScroll() {
  const bar = document.querySelector(".topbar");
  // The menu slides in once the title photo has scrolled away.
  new IntersectionObserver(([entry]) => bar.classList.toggle("is-visible", !entry.isIntersecting))
    .observe(document.querySelector(".hero"));
  const links = [...bar.querySelectorAll("a[data-target]")];
  const sections = [...document.querySelectorAll(".chapter")];
  const update = () => {
    let current = null;
    for (const sec of sections) if (sec.getBoundingClientRect().top < window.innerHeight * 0.4) current = sec.id;
    links.forEach((a) => a.classList.toggle("is-current", a.dataset.target === current));
  };
  window.addEventListener("scroll", update, { passive: true });
  update();
}

// Measure the page width without the scrollbar, so text and widths scale together.
function setFrame() {
  document.documentElement.style.setProperty("--frame", Math.min(document.documentElement.clientWidth, 1440) + "px");
}
setFrame();
window.addEventListener("resize", setFrame);

(async function start() {
  buildMenu();
  const story = document.querySelector(".story");
  for (const c of CHARACTERS) await renderChapter(c, story);
  watchScroll();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
})();
