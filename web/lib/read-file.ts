/** Reads a PDF inside the browser. Nothing is uploaded. */
export async function readPdf(file: File): Promise<{ text: string; pages: number }> {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdf.getDocument({ data: await file.arrayBuffer() });
  try {
    const doc = await task.promise;
    let text = '';
    for (let n = 1; n <= Math.min(doc.numPages, 10); n++) {
      const page = await doc.getPage(n);
      let y: number | null = null;
      for (const item of (await page.getTextContent()).items) {
        if (!('str' in item)) continue;
        // A new height on the page is a new line, also when the file does not say so.
        if (y !== null && Math.abs(item.transform[5] - y) > 4 && !text.endsWith('\n')) text += '\n';
        text += item.str + (item.hasEOL ? '\n' : '');
        if (item.str.trim()) y = item.transform[5];
      }
      // Links behind words such as "GitHub"
      for (const a of await page.getAnnotations()) if (a.url) text += `\n${a.url}`;
      text += '\n';
    }
    return { text, pages: doc.numPages };
  } finally { void task.destroy(); }
}

/** Reads a Word file inside the browser. */
export async function readDocx(file: File): Promise<{ text: string; pages: null }> {
  const mammoth = await import('mammoth');
  // Mammoth's plain text drops list markers, and the bullets tell us which lines belong together
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) });
  const doc = new DOMParser().parseFromString(value, 'text/html'), lines: string[] = [];
  for (const el of doc.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6')) {
    if (el.tagName === 'P' && el.closest('li')) continue;
    for (const br of el.querySelectorAll('br')) br.replaceWith('\n');
    lines.push(`${/^H\d$/.test(el.tagName) ? '\n' : ''}${el.tagName === 'LI' ? '• ' : ''}${[...el.childNodes].filter((n) => !/^(?:UL|OL)$/.test(n.nodeName)).map((n) => n.textContent).join('')}`);
  }
  for (const a of doc.querySelectorAll('a[href^="http"]')) lines.push(a.getAttribute('href')!);
  return { text: lines.join('\n'), pages: null };
}
