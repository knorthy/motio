export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Give the browser time to start the download before dropping the file.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
