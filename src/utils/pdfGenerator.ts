import jsPDF from "jspdf";
import html2canvas from "html2canvas";

/**
 * Converts unsupported CSS color functions (like oklab, oklch, lab, lch) to standard rgb/hex/rgba format.
 */
function convertUnsupportedCssColors(cssText: string): string {
  if (!cssText || !/(oklab|oklch|lab|lch|color)/i.test(cssText)) return cssText;

  const dummyCanvas = document.createElement("canvas");
  const ctx = dummyCanvas.getContext("2d");

  return cssText.replace(/(oklab|oklch|lab|lch|color)\([^)]+\)/gi, (match) => {
    if (!ctx) return "#0f172a";
    try {
      ctx.fillStyle = "#000000";
      ctx.fillStyle = match;
      const resolved = ctx.fillStyle;
      if (resolved && resolved !== "#000000" && !/(oklab|oklch|lab|lch|color)/i.test(resolved)) {
        return resolved;
      }
    } catch {
      // fallback
    }
    return "#0f172a";
  });
}

function sanitizeElementColors(offscreen: HTMLElement) {
  const dummyCanvas = document.createElement("canvas");
  const ctx = dummyCanvas.getContext("2d");

  const toRgb = (colorVal: string): string => {
    if (!colorVal || !/(oklab|oklch|lab|lch|color)/i.test(colorVal)) return colorVal;
    if (!ctx) return "#0f172a";
    try {
      ctx.fillStyle = "#000000";
      ctx.fillStyle = colorVal;
      const res = ctx.fillStyle;
      if (res && res !== "#000000" && !/(oklab|oklch|lab|lch|color)/i.test(res)) {
        return res;
      }
    } catch {
      // fallback
    }
    return "#0f172a";
  };

  const allNodes = [offscreen, ...Array.from(offscreen.querySelectorAll("*"))] as HTMLElement[];

  allNodes.forEach((el) => {
    if (el.classList && el.classList.contains("no-print")) {
      el.remove();
      return;
    }

    if (el.style && el.style.cssText) {
      if (/(oklab|oklch|lab|lch|color)/i.test(el.style.cssText)) {
        el.style.cssText = convertUnsupportedCssColors(el.style.cssText);
      }
    }

    try {
      const computed = window.getComputedStyle(el);
      const props = ["color", "backgroundColor", "borderColor", "outlineColor"];
      props.forEach((prop) => {
        const val = computed.getPropertyValue(prop);
        if (val && /(oklab|oklch|lab|lch|color)/i.test(val)) {
          el.style.setProperty(prop, toRgb(val), "important");
        }
      });
    } catch {
      // ignore
    }
  });
}

function generateFallbackTextPDF(element: HTMLElement, filename: string) {
  try {
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const textContent = element.innerText || element.textContent || "";
    const lines = textContent.split("\n").map((l) => l.trim()).filter(Boolean);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(14);
    pdf.text("GOVERNMENT OF INDIA • BPL SMART RATION RECEIPT", 15, 18);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);

    let y = 28;
    lines.forEach((line) => {
      if (y > 275) {
        pdf.addPage();
        y = 20;
      }
      const splitLines = pdf.splitTextToSize(line, 180);
      splitLines.forEach((splitLine: string) => {
        pdf.text(splitLine, 15, y);
        y += 5.5;
      });
    });

    pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
  } catch (e) {
    console.error("Fallback PDF generation failed:", e);
  }
}

export async function downloadElementAsPDF(
  element: HTMLElement | null,
  filename: string = "Official_Ration_Receipt.pdf"
): Promise<boolean> {
  if (!element) {
    console.error("PDF generation failed: Element not found");
    return false;
  }

  // Create an offscreen wrapper attached directly to document.body
  // This avoids "Unable to find element in cloned iframe" errors in html2canvas
  const offscreen = document.createElement("div");
  offscreen.style.position = "fixed";
  offscreen.style.top = "0";
  offscreen.style.left = "-9999px";
  offscreen.style.width = "650px";
  offscreen.style.backgroundColor = "#ffffff";
  offscreen.style.color = "#0f172a";
  offscreen.style.padding = "24px";
  offscreen.style.boxSizing = "border-box";
  offscreen.style.fontFamily = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
  offscreen.style.zIndex = "-9999";

  // Copy HTML content
  offscreen.innerHTML = element.innerHTML;
  document.body.appendChild(offscreen);

  try {
    // Sanitize element nodes inside offscreen wrapper to replace any unsupported color styles (oklab, oklch, lab, lch)
    sanitizeElementColors(offscreen);

    const canvas = await html2canvas(offscreen, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: 700,
      onclone: (clonedDoc) => {
        // Guarantee cloned document is rendered in crisp Light Mode with high contrast
        clonedDoc.documentElement.classList.remove("dark");
        clonedDoc.documentElement.setAttribute("data-theme", "light");
        clonedDoc.documentElement.style.backgroundColor = "#ffffff";
        clonedDoc.documentElement.style.color = "#111827";
        if (clonedDoc.body) {
          clonedDoc.body.style.backgroundColor = "#ffffff";
          clonedDoc.body.style.color = "#111827";
        }

        // Inject print-safe styles into cloned document
        const printStyle = clonedDoc.createElement("style");
        printStyle.textContent = `
          * { color: #111827 !important; box-sizing: border-box !important; }
          body { background: #ffffff !important; color: #111827 !important; }
          .receipt-container, #printable-receipt-modal { background: #ffffff !important; color: #111827 !important; }
          h2, .receipt-title { color: #0f172a !important; font-weight: 900 !important; font-size: 19px !important; text-align: center !important; }
          .receipt-subtitle { color: #475569 !important; font-size: 12px !important; font-weight: 600 !important; text-align: center !important; text-transform: uppercase !important; }
          .receipt-voucher-wrapper { margin: 12px 0 16px 0 !important; text-align: left !important; }
          .receipt-voucher { background-color: #ffffff !important; border: 1.5px solid #1e293b !important; color: #0f172a !important; font-weight: 800 !important; font-family: monospace !important; padding: 4px 12px !important; border-radius: 6px !important; }
          .receipt-meta { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 20px !important; }
          .receipt-label { color: #64748b !important; font-weight: 700 !important; font-size: 10px !important; text-transform: uppercase !important; }
          .receipt-recipient-name, .receipt-officer-name { color: #0f172a !important; font-weight: 800 !important; font-size: 14px !important; }
          .receipt-family-box { background-color: #ffffff !important; border: 1px solid #cbd5e1 !important; border-radius: 8px !important; }
          .receipt-family-member span { color: #0f172a !important; font-weight: 600 !important; }
          .receipt-relation { color: #64748b !important; font-size: 10px !important; font-weight: 700 !important; }
          table, .receipt-table { border: 1.5px solid #334155 !important; width: 100% !important; border-collapse: collapse !important; border-radius: 6px !important; overflow: hidden !important; }
          th { background-color: #f8fafc !important; color: #0f172a !important; border-bottom: 1.5px solid #334155 !important; font-weight: 800 !important; font-size: 11px !important; }
          td { border-bottom: 1px solid #e2e8f0 !important; color: #0f172a !important; font-size: 12px !important; }
          td:last-child { font-weight: 900 !important; text-align: right !important; }
          .receipt-footer { border-top: 1.5px dashed #64748b !important; padding-top: 18px !important; margin-top: 18px !important; }
          .receipt-date { color: #0f172a !important; font-weight: 800 !important; font-size: 13px !important; }
          .receipt-sign-box { border-bottom: 1.5px solid #334155 !important; color: #1e293b !important; font-weight: 600 !important; font-style: italic !important; font-family: serif !important; text-align: center !important; }
        `;
        clonedDoc.head.appendChild(printStyle);

        // Remove or fix unsupported color functions in cloned document style tags
        const styleTags = clonedDoc.querySelectorAll("style");
        styleTags.forEach((styleTag) => {
          if (styleTag.textContent && /(oklab|oklch|lab|lch|color)/i.test(styleTag.textContent)) {
            styleTag.textContent = convertUnsupportedCssColors(styleTag.textContent);
          }
        });

        // Also fix inline element styles
        const clonedElements = clonedDoc.querySelectorAll("*");
        clonedElements.forEach((node) => {
          const el = node as HTMLElement;
          if (el.style && el.style.cssText && /(oklab|oklch|lab|lch|color)/i.test(el.style.cssText)) {
            el.style.cssText = convertUnsupportedCssColors(el.style.cssText);
          }
        });
      },
    });

    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    const margin = 10;
    const availableWidth = pdfWidth - margin * 2;
    const availableHeight = pdfHeight - margin * 2;

    let finalWidth = availableWidth;
    let finalHeight = (canvas.height * availableWidth) / canvas.width;

    // Fit strictly onto a single A4 page with no second page overflow
    if (finalHeight > availableHeight) {
      finalHeight = availableHeight;
      finalWidth = (canvas.width * availableHeight) / canvas.height;
    }

    const xOffset = margin + (availableWidth - finalWidth) / 2;
    const yOffset = margin;

    pdf.addImage(imgData, "PNG", xOffset, yOffset, finalWidth, finalHeight);

    pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
    return true;
  } catch (err) {
    console.error("Failed to generate PDF via html2canvas/jsPDF, using fallback:", err);
    generateFallbackTextPDF(element, filename);
    return true;
  } finally {
    if (document.body.contains(offscreen)) {
      document.body.removeChild(offscreen);
    }
  }
}


