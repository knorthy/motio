// For `npm test`: lets Node load lib/*.ts the way the bundler does. Pictures (the template PNGs) become a
// stand-in with a `src`, and a relative import may leave off ".ts". Loaded with --import before the tests.
import { register } from "node:module";
import { isMainThread } from "node:worker_threads";

const PICTURE = /\.(png|jpe?g|webp|gif|svg)$/i;

export async function resolve(specifier, context, next) {
  if (PICTURE.test(specifier)) return { url: `stub-picture:${specifier}`, shortCircuit: true };
  try {
    return await next(specifier, context);
  } catch (error) {
    if (specifier.startsWith(".") && !/\.[cm]?[jt]s$/.test(specifier)) return next(`${specifier}.ts`, context);
    throw error;
  }
}

export async function load(url, context, next) {
  if (url.startsWith("stub-picture:")) return { format: "module", source: `export default { src: ${JSON.stringify(url.slice(13))} };`, shortCircuit: true };
  return next(url, context);
}

// This same file serves as the hooks above; they run on Node's loader thread, so register only from the main one.
if (isMainThread) register(import.meta.url);
