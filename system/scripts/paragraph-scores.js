const normalize = s => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z]+/g," ").trim();
const documents = new Map();
let active;
async function getScore(id) {
  if (!documents.has(id)) {
    const pdf = await import("../node_modules/pdfjs-dist/build/pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc = new URL("../node_modules/pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
    const url = new URL("../../assets/local-scores/" + id + ".pdf", import.meta.url);
    documents.set(id, pdf.getDocument({url:url.href}).promise.catch(error => {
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
  let generation = 0, task;
  async function render() {
    if (drive) {
      const frame = document.createElement("iframe");
      frame.title = title + " · Creemens";
      frame.src = "https://drive.google.com/file/d/" + score.driveId + "/preview";
      frame.referrerPolicy = "no-referrer";
      status.after(frame);
      return;
    }
    const current = ++generation;
    status.textContent = "Loading music…";
    try {
      const doc = await getScore(score.driveId);
      if (doc.numPages !== score.pages.length) throw Error("Score pagination changed");
      const page = await doc.getPage(number);
      if (current !== generation) return;
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-label", title + " · Byzantine notation");
      const viewport = page.getViewport({scale: 1800 / page.getViewport({scale:1}).width});
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      task = page.render({canvas, viewport});
      await task.promise;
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
    task?.cancel();
    panel.querySelector("canvas, iframe")?.remove();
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
