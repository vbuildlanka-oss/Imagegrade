/**
 * Triggers a file download for a URL. Works for same-origin blob URLs and
 * attempts to fetch cross-origin URLs (e.g. Replicate output) into a blob so
 * the browser saves them instead of navigating. Falls back to opening the URL.
 */
export async function downloadUrl(url: string, filename: string): Promise<void> {
  try {
    if (url.startsWith("blob:") || url.startsWith("data:")) {
      triggerAnchor(url, filename);
      return;
    }
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    triggerAnchor(objectUrl, filename);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
  } catch {
    // Cross-origin fetch blocked or failed — open the image in a new tab.
    window.open(url, "_blank", "noopener");
  }
}

function triggerAnchor(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
