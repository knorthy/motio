// The removal keys for strips this browser put on the wall, so only the person who added one can take it down.
const KEY = "motio-wall";

function read(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function rememberMine(id: string, token: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: token }));
  } catch {}
}
export function forgetMine(id: string) {
  const all = read();
  delete all[id];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}
export const isMine = (id: string) => id in read();
export const mineToken = (id: string) => read()[id] ?? "";
