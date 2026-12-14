// Roda na WebView antes da cena: limita a 30 fps, permite pausar, mede o fps real e repassa erros ao app.
export const scenePauseScript = (paused: boolean) => `window.__setScenePaused(${paused}); true;`

export const SCENE_PROBE = `(function () {
  var post = function (data) { window.ReactNativeWebView.postMessage(JSON.stringify(data)) };

  // 30 fps: todos os callbacks do mesmo quadro (mesmo timestamp) rodam ou esperam juntos.
  var nativeRaf = window.requestAnimationFrame.bind(window);
  var FRAME_MS = 1000 / 30 - 2, lastAllowed = -1e9, currentTime = -1, currentAllowed = true, drawn = 0;
  var allowed = function (time) {
    if (time !== currentTime) {
      currentTime = time;
      currentAllowed = time - lastAllowed >= FRAME_MS;
      if (currentAllowed) { lastAllowed = time; drawn++ }
    }
    return currentAllowed;
  };
  window.requestAnimationFrame = function (callback) {
    return nativeRaf(function tick(time) { allowed(time) ? callback(time) : nativeRaf(tick) });
  };

  // Mede depois do aquecimento; pausar invalida a medição em curso e retomar começa outra.
  var SLOW_FPS = 20, WARMUP_MS = 4000, WINDOW_MS = 4000, measurement = 0;
  var measure = function () {
    var current = ++measurement;
    setTimeout(function () {
      var start = drawn;
      setTimeout(function () {
        if (current !== measurement) return;
        var fps = Math.round((drawn - start) * 1000 / WINDOW_MS);
        post({ type: 'fps', fps: fps, slow: fps < SLOW_FPS });
      }, WINDOW_MS);
    }, WARMUP_MS);
  };

  // A cena para o próprio laço de desenho quando a página fica oculta; o app usa isso ao sair da tela.
  var paused = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return paused } });
  window.__setScenePaused = function (value) {
    if (paused === value) return;
    paused = value;
    measurement++;
    document.dispatchEvent(new Event('visibilitychange'));
    if (!paused) measure();
  };

  var webgl2 = false;
  try { webgl2 = !!document.createElement('canvas').getContext('webgl2') } catch (e) {}
  post({ type: 'webgl2', ok: webgl2 });
  window.addEventListener('error', function (e) { post({ type: 'error', message: String(e.message) }) });
  window.addEventListener('unhandledrejection', function (e) { post({ type: 'error', message: 'promise: ' + String(e.reason) }) });
  measure();
})(); true;`

export type SceneMessage =
  | { type: 'webgl2'; ok: boolean }
  | { type: 'error'; message: string }
  | { type: 'fps'; fps: number; slow: boolean }
