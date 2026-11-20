// Termux/Android build shims for the web toolchain, applied with
// `NODE_OPTIONS="--require <this file>"` together with `NAPI_RS_FORCE_WASI=1`.
//
// rspack's native binding is a glibc build for `linux-arm64-gnu`; Android has
// bionic and no `libgcc_s.so.1`, so it cannot be dlopen'd at all (and the
// `android-arm64` variant rspack looks for first does not exist on npm). We
// therefore run rspack through its WebAssembly build.
//
// That build preopens the filesystem root, `path.parse(process.cwd()).root`
// ("/"), which the app sandbox cannot open (EACCES) — uvwasi_init fails before
// any build work starts. It is also a wider preopen than the build needs:
// everything it touches lives under the project directory. We rewrite the two
// generated loader files to preopen the working directory instead.
//
// Note we deliberately do NOT fake `process.platform`. It looks tempting, but
// lightningcss dispatches on it too, and on this device the Android build of
// lightningcss is the one that actually loads.
//
// This file is a local-development aid only. It changes nothing in a deployed
// build, and the frontend it produces is what a normal Linux build would emit.
const fs = require('node:fs')
const path = require('node:path')

// The generated loader is two files: `rspack.wasi.cjs` runs on the main thread
// and `wasi-worker.mjs` is the worker thread that instantiates the module. Both
// build the same preopen, so both need the rewrite.
const wasiFiles = ['rspack.wasi.cjs', 'wasi-worker.mjs']
const wasiDir = path.join(
  __dirname,
  '..',
  'node_modules',
  '@rspack',
  'binding-wasm32-wasi'
)
const preopenAnchors = [
  'const __rootDir = __nodePath.parse(process.cwd()).root',
  'const __rootDir = parse(process.cwd()).root;',
]

for (const file of wasiFiles) {
  const target = path.join(wasiDir, file)
  let source
  try {
    source = fs.readFileSync(target, 'utf8')
  } catch (err) {
    // Only the WASI path needs these files; a native-binding build must not
    // fail because the wasm package is absent.
    if (err.code === 'ENOENT' && !process.env.NAPI_RS_FORCE_WASI) break
    throw err
  }
  if (source.includes('__starpost_preopen')) continue

  const anchor = preopenAnchors.find((a) => source.includes(a))
  if (!anchor) {
    // The generated file changed shape (rspack upgrade). Fail loudly rather
    // than silently building with a preopen of "/" that cannot be opened.
    throw new Error(
      `cannot find preopen anchor in ${target} — update web/scripts/platform-linux.cjs`
    )
  }
  const backup = target + '.orig'
  if (!fs.existsSync(backup)) fs.writeFileSync(backup, source)
  fs.writeFileSync(
    target,
    source.replace(
      anchor,
      'const __rootDir = process.cwd() /* __starpost_preopen */;'
    )
  )
}
