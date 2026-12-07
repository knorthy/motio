// Getting a file onto someone's device works differently everywhere:
// - Phones and tablets (iOS, iPadOS, Android): the share sheet, which offers "Save Image" / "Save to Files".
//   Safari only opens it straight from a tap, so the file must already be made when the tap lands.
// - Computers (Windows, macOS, Linux): an ordinary download. Their share dialogs are not what "Download" means.
// - In-app browsers (Instagram, Messenger, TikTok, Android WebViews…) ignore downloads entirely,
//   so the person saves the picture by hand instead ("manual").
export type Saved = "shared" | "downloaded" | "cancelled" | "manual";

export function device() {
  const ua = navigator.userAgent;
  // iPadOS Safari calls itself a Mac; a touch screen gives it away.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const inApp = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|Bytedance|Snapchat|Twitter|LinkedInApp|Pinterest|; wv\)/i.test(ua);
  return { ios, android, inApp, touch: ios || android };
}

// Call this straight from the click, before any `await`, or Safari refuses the share sheet.
export async function save(blob: Blob, name: string): Promise<Saved> {
  const { ios, touch, inApp } = device();
  if (inApp) return "manual";

  if (touch) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return "shared";
      } catch (e) {
        if ((e as DOMException).name === "AbortError") return "cancelled";
        return "manual"; // usually the tap "expired"; the manual box gives a fresh one
      }
    }
    // Older iPhones without file sharing put downloads somewhere people can't find.
    if (ios) return "manual";
  }

  download(blob, name);
  return "downloaded";
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Firefox and Safari read the file after the click returns; revoking too soon breaks the download.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const blobUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export const canvasBlob = (canvas: HTMLCanvasElement, type = "image/png", quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the picture"))), type, quality));
