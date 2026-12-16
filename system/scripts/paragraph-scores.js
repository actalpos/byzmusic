const normalize = s => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z]+/g," ").trim();
const documents = new Map();
// Keep only the three most recently requested public pages in memory.
const pages = new Map();
let active;
async function getScore(id) {
  if (!documents.has(id)) {
    const loading = import("../node_modules/pdfjs-dist/build/pdf.min.mjs").then(pdf => {
      pdf.GlobalWorkerOptions.workerSrc = new URL("../node_modules/pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
      const url = new URL("../../assets/local-scores/" + id + ".pdf", import.meta.url);
      return pdf.getDocument({url:url.href}).promise;
    });
    documents.set(id, loading.catch(error => {
      documents.delete(id);
      throw error;
    }));
  }
  return documents.get(id);
}

function attach(p, score, number) {
  const box = document.createElement("div");
  box.className = "paragraph-score";
  box.innerHTML = `
    <button class="score-toggle" type="button" aria-expanded="false">♫ Show music</button>
    <section hidden>
      <div class="score-tools">
        <span>Byzantine notation · Page ${number}</span>
        <button type="button" class="score-close">Close ×</button>
      </div>
      <div class="score-sheet"><span role="status"></span></div>
      <button type="button" class="score-end">Close music ↑</button>
    </section>`;
  const [toggle, close, end] = box.querySelectorAll("button");
  const panel = box.querySelector("section");
  panel.id = "score-" + score.driveId + "-" + number;
  const drive = score.viewer === "drive";
  const title = drive ? score.incipit : score.pages[number-1];
  if (drive) {
    box.querySelector(".score-tools span").textContent = "Creemens · Google Drive";
    const link = document.createElement("a");
    link.href = "https://drive.google.com/file/d/" + score.driveId + "/view";
    link.textContent = "Open in Google Drive";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    box.querySelector(".score-sheet").after(link);
  }
  panel.setAttribute("aria-label", title);
  toggle.setAttribute("aria-controls", panel.id);
  const status = box.querySelector("[role=status]");
  let generation = 0;
  async function draw(width) {
    const doc = await getScore(score.driveId);
    if (doc.numPages !== score.pages.length) throw Error("Score pagination changed");
    const page = await doc.getPage(number);
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-label", title + " · Byzantine notation");
    const viewport = page.getViewport({scale: width / page.getViewport({scale:1}).width});
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({canvas, viewport}).promise;
    return canvas;
  }
  function prepare() {
    if (drive) {
      if (!panel.querySelector("iframe")) {
        const frame = document.createElement("iframe");
        frame.title = title + " · Creemens";
        frame.referrerPolicy = "no-referrer";
        frame.src = "https://drive.google.com/file/d/" + score.driveId + "/preview";
        status.textContent = "Loading Google Drive…";
        frame.onload = () => { status.textContent = ""; };
        status.after(frame);
      }
      return;
    }
    const width = Math.min(1800, Math.max(960, Math.ceil(box.clientWidth * 2)));
    const key = panel.id + "-" + width;
    let ready = pages.get(key);
    if (!ready) {
      ready = draw(width);
      ready.catch(() => { if (pages.get(key) === ready) pages.delete(key); });
    }
    pages.delete(key);
    pages.set(key, ready);
    if (pages.size > 3) pages.delete(pages.keys().next().value);
    return ready;
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && panel.hidden) prepare();
    }, {rootMargin: drive ? "400px 0px" : "250px 0px"});
    observer.observe(toggle);
  }
  async function render() {
    if (drive) return prepare();
    const current = ++generation;
    status.textContent = "Loading music…";
    try {
      const canvas = await prepare();
      if (current !== generation) return;
      status.textContent = "";
      status.after(canvas);
    } catch (error) {
      if (current !== generation) return;
      console.error(error);
      status.textContent = "Music unavailable. Open the full score from the hymn title.";
    }
  }
  function collapse(restore = true) {
    ++generation;
    panel.querySelector("canvas")?.remove();
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "♫ Show music";
    active = null;
    if (restore) {
      toggle.focus({preventScroll:true});
      if (toggle.getBoundingClientRect().top < 0) toggle.scrollIntoView({block:"center"});
    }
  }
  toggle.onclick = () => {
    if (!panel.hidden) return collapse();
    const before = toggle.getBoundingClientRect().top;
    active?.(false);
    window.scrollBy(0, toggle.getBoundingClientRect().top - before);
    active = collapse;
    toggle.textContent = "Hide music";
    toggle.setAttribute("aria-expanded", "true");
    panel.hidden = false;
    render();
  };
  close.onclick = end.onclick = () => collapse();
  p.after(box);
}
async function init() {
  if (!["localhost","127.0.0.1","[::1]"].includes(location.hostname)) return;
  const scores = await (await fetch(new URL("../data/inlineMusic.json",import.meta.url))).json();
  const paragraphs = [...document.querySelectorAll("p")];
  for (const score of scores) {
    const entries = score.viewer === "drive" ? [score.incipit] : score.pages;
    entries.forEach((line, i) => {
      const matches = paragraphs.filter(p => normalize(p.textContent).startsWith(normalize(line)+" "));
      if (matches.length !== 1) return;
      attach(matches[0], score, i+1);
      if (score.anchor) matches[0].nextElementSibling.id = score.anchor;
    });
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape") active?.(); });
  if (location.hash === "#doxastica") {
    document.getElementById("doxastica")?.previousElementSibling.scrollIntoView();
  } else if (location.hash === "#inline-music") {
    const first = document.querySelector(".score-toggle");
    first?.click();
    first?.parentElement.previousElementSibling.scrollIntoView();
  }
}
if (document.readyState === "complete") init();
else window.addEventListener("load", init, {once:true});
