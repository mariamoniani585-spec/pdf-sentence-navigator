import * as pdfjsLib from "./pdfjs/pdf.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc = "./pdfjs/pdf.worker.mjs";

const fileInput = document.getElementById("fileInput");
const viewer = document.getElementById("viewer");
const statusBox = document.getElementById("status");

let sentenceGroups = [];
let currentSentenceIndex = -1;
let counter = null;

fileInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    showError("Please choose a PDF file.");
    return;
  }

  try {
    resetViewer();
    statusBox.classList.remove("error");
    statusBox.textContent = "Loading PDF…";

    const bytes = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      statusBox.textContent = `Rendering page ${pageNumber} of ${pdf.numPages}…`;
      await renderPage(pdf, pageNumber);
    }

    statusBox.textContent =
      sentenceGroups.length > 0
        ? `Ready. Found ${sentenceGroups.length} sentences. Press Tab to begin.`
        : "PDF loaded, but no readable text was found.";

    if (sentenceGroups.length > 0) {
      currentSentenceIndex = 0;
      highlightCurrentSentence();
    }
  } catch (error) {
    console.error(error);
    showError("The PDF could not be opened. Try another text-based PDF.");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || sentenceGroups.length === 0) return;

  event.preventDefault();

  if (event.shiftKey) {
    currentSentenceIndex =
      (currentSentenceIndex - 1 + sentenceGroups.length) % sentenceGroups.length;
  } else {
    currentSentenceIndex =
      (currentSentenceIndex + 1) % sentenceGroups.length;
  }

  highlightCurrentSentence();
});

async function renderPage(pdf, pageNumber) {
  const page = await pdf.getPage(pageNumber);

  const baseViewport = page.getViewport({ scale: 1 });
  const maxWidth = Math.min(920, window.innerWidth - 40);
  const scale = Math.max(0.8, maxWidth / baseViewport.width);
  const viewport = page.getViewport({ scale });

  const pageElement = document.createElement("section");
  pageElement.className = "page";
  pageElement.style.width = `${viewport.width}px`;
  pageElement.style.height = `${viewport.height}px`;
  pageElement.dataset.pageNumber = String(pageNumber);

  const canvas = document.createElement("canvas");
  const outputScale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(viewport.width * outputScale);
  canvas.height = Math.floor(viewport.height * outputScale);
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;

  const context = canvas.getContext("2d", { alpha: false });
  const transform =
    outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

  pageElement.appendChild(canvas);

  const textLayer = document.createElement("div");
  textLayer.className = "text-layer";
  pageElement.appendChild(textLayer);

  viewer.appendChild(pageElement);

  await page.render({
    canvasContext: context,
    transform,
    viewport
  }).promise;

  const textContent = await page.getTextContent();
  const itemRecords = [];
  let pageText = "";

  for (const item of textContent.items) {
    if (!item.str) continue;

    const start = pageText.length;
    pageText += item.str;
    const end = pageText.length;

    if (item.hasEOL) {
      pageText += "\n";
    } else {
      pageText += " ";
    }

    const span = document.createElement("span");
    span.className = "text-item";
    span.textContent = item.str;

    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
    const angle = Math.atan2(tx[1], tx[0]);
    const fontHeight = Math.hypot(tx[2], tx[3]);

    span.style.left = `${tx[4]}px`;
    span.style.top = `${tx[5] - fontHeight}px`;
    span.style.fontSize = `${fontHeight}px`;
    span.style.fontFamily = item.fontName || "sans-serif";
    span.style.transform = `rotate(${angle}rad)`;

    textLayer.appendChild(span);
    itemRecords.push({ start, end, span });
  }

  const ranges = splitIntoSentenceRanges(pageText);

  for (const range of ranges) {
    const spans = itemRecords
      .filter((record) => record.end > range.start && record.start < range.end)
      .map((record) => record.span);

    if (spans.length > 0) {
      sentenceGroups.push({
        spans,
        text: pageText.slice(range.start, range.end).trim(),
        pageElement
      });
    }
  }
}

function splitIntoSentenceRanges(text) {
  const ranges = [];

  if ("Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "sentence" });
    for (const segment of segmenter.segment(text)) {
      const sentence = segment.segment.trim();
      if (!sentence) continue;

      const leadingWhitespace = segment.segment.search(/\S|$/);
      const start = segment.index + leadingWhitespace;
      const end = segment.index + segment.segment.length;
      ranges.push({ start, end });
    }
    return ranges;
  }

  const regex = /[^.!?…]+(?:[.!?…]+(?:["'”’)\]]*)|$)/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const leadingWhitespace = raw.search(/\S|$/);
    const start = match.index + leadingWhitespace;
    const end = match.index + raw.length;

    if (text.slice(start, end).trim()) {
      ranges.push({ start, end });
    }
  }

  return ranges;
}

function highlightCurrentSentence() {
  document
    .querySelectorAll(".text-item.active-sentence")
    .forEach((element) => element.classList.remove("active-sentence"));

  const group = sentenceGroups[currentSentenceIndex];
  if (!group) return;

  group.spans.forEach((span) => span.classList.add("active-sentence"));

  group.spans[0].scrollIntoView({
    behavior: "smooth",
    block: "center",
    inline: "nearest"
  });

  if (!counter) {
    counter = document.createElement("div");
    counter.className = "sentence-counter";
    document.body.appendChild(counter);
  }

  counter.textContent = `${currentSentenceIndex + 1} / ${sentenceGroups.length}`;
  statusBox.textContent = group.text || "Sentence selected.";
}

function resetViewer() {
  viewer.innerHTML = "";
  sentenceGroups = [];
  currentSentenceIndex = -1;

  if (counter) {
    counter.remove();
    counter = null;
  }
}

function showError(message) {
  statusBox.textContent = message;
  statusBox.classList.add("error");
}
