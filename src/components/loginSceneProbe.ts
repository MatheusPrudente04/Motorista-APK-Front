// Roda na WebView antes da cena: checa WebGL2, repassa erros e console e relata o estado do canvas ao app.
export const SCENE_PROBE = `(function () {
  var post = function (data) { window.ReactNativeWebView.postMessage(JSON.stringify(data)) };
  var text = function (args) { return Array.prototype.map.call(args, function (a) {
    try { return a instanceof Error ? a.message : typeof a === 'object' ? JSON.stringify(a) : String(a) } catch (e) { return String(a) }
  }).join(' ') };
  var ok = false;
  try { ok = !!document.createElement('canvas').getContext('webgl2') } catch (e) {}
  post({ type: 'webgl2', ok: ok });
  window.addEventListener('error', function (e) { post({ type: 'error', message: String(e.message) }) });
  window.addEventListener('unhandledrejection', function (e) { post({ type: 'error', message: 'promise: ' + text([e.reason]) }) });
  ['error', 'warn'].forEach(function (level) {
    var original = console[level];
    console[level] = function () { post({ type: 'log', level: level, message: text(arguments) }); original.apply(console, arguments) };
  });
  var reports = 0;
  var report = function () {
    var canvas = document.querySelector('canvas');
    var page = document.querySelector('.page');
    var fallback = document.querySelector('.scene-fallback');
    post({ type: 'status', status: {
      viewport: innerWidth + 'x' + innerHeight,
      hidden: document.hidden,
      canvas: canvas ? canvas.clientWidth + 'x' + canvas.clientHeight : null,
      canvasPixels: canvas ? canvas.width + 'x' + canvas.height : null,
      devicePixelRatio: devicePixelRatio,
      query: location.search,
      ready: !!(page && page.classList.contains('scene-ready')),
      fallback: fallback ? fallback.textContent : null,
    } });
    if (++reports < 6) setTimeout(report, 2000);
  };
  setTimeout(report, 1000);
})(); true;`

export type SceneStatus = {
  viewport: string
  hidden: boolean
  canvas: string | null
  canvasPixels: string | null
  devicePixelRatio: number
  query: string
  ready: boolean
  fallback: string | null
}

export type SceneMessage =
  | { type: 'webgl2'; ok: boolean }
  | { type: 'error'; message: string }
  | { type: 'log'; level: 'error' | 'warn'; message: string }
  | { type: 'status'; status: SceneStatus }
