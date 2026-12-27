import type { ExtractedDoc } from '../types';

export async function extractDocument(file: File): Promise<ExtractedDoc> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) {
    return { kind: 'pdf', pages: await extractPdf(file) };
  }
  if (lower.endsWith('.pptx')) {
    return { kind: 'pptx', pages: await extractPptx(file) };
  }
  throw new Error('Please choose a .pdf or .pptx file.');
}

async function extractPdf(file: File): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import('unpdf');
  let pages: string[];
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await getDocumentProxy(data);
    const result = await extractText(pdf, { mergePages: false });
    const rawPages = Array.isArray(result.text) ? result.text : [result.text];
    pages = rawPages.map((page) => page.replace(/\s+/g, ' ').trim()).filter(Boolean);
  } catch {
    throw new Error('I could not open this PDF. It may be damaged or password-protected.');
  }
  if (pages.length === 0) {
    throw new Error('This PDF has no selectable text. Scanned image PDFs need OCR.');
  }
  return pages;
}

async function extractPptx(file: File): Promise<string[]> {
  const JSZip = (await import('jszip')).default;
  let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error('I could not open this PowerPoint file. It may be damaged.');
  }

  const slides = Object.keys(zip.files)
    .map((path) => ({ path, match: /^ppt\/slides\/slide(\d+)\.xml$/.exec(path) }))
    .filter((entry): entry is { path: string; match: RegExpExecArray } => entry.match !== null)
    .sort((a, b) => Number(a.match[1]) - Number(b.match[1]));

  if (slides.length === 0) {
    throw new Error('This PowerPoint file has no readable slides.');
  }

  const parser = new DOMParser();
  const pages: string[] = [];

  for (const slide of slides) {
    const slideFile = zip.file(slide.path);
    if (!slideFile) continue;
    const slideDoc = parser.parseFromString(await slideFile.async('string'), 'application/xml');
    const lines: string[] = [];
    for (const paragraph of Array.from(slideDoc.getElementsByTagName('a:p'))) {
      const text = Array.from(paragraph.getElementsByTagName('a:t'))
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (text) lines.push(text);
    }

    const notesFile = zip.file(`ppt/notesSlides/notesSlide${slide.match[1]}.xml`);
    if (notesFile) {
      try {
        const notesDoc = parser.parseFromString(await notesFile.async('string'), 'application/xml');
        const notes = Array.from(notesDoc.getElementsByTagName('a:t'))
          .map((node) => node.textContent ?? '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (notes) lines.push(notes);
      } catch {
        // Speaker notes are optional.
      }
    }

    const page = lines.join('\n').replace(/[ \t]+/g, ' ').trim();
    if (page) pages.push(page);
  }

  if (pages.length === 0) {
    throw new Error('This PowerPoint file has no readable text.');
  }
  return pages;
}
