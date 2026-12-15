import type { Palette } from '../../theme'

export const DAMAGE_TYPES = ['Amassado', 'Quebrado', 'Furado', 'Arranhado', 'Outros']

// Editor de avarias da página avarias_gerais, para uma vista: desenhar, classificar e gerar o JPG com a legenda.
// Em vez de chamar o workflow do Bubble (com a chave no HTML), devolve a imagem ao app, que envia pela API.
export function editorHtml(photo: string, colors: Palette) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<style>
body{margin:0;padding:12px;font-family:sans-serif;background:${colors.mint};color:${colors.ink}}
canvas{display:block;width:100%;height:auto;touch-action:none;border-radius:10px;background:#111}
button{padding:12px 14px;border:1px solid ${colors.line};border-radius:10px;background:${colors.surface};color:${colors.ink};font-size:15px}
.row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.box{background:${colors.surface};border:1px solid ${colors.line};border-radius:10px;padding:10px;margin:8px 0}
textarea{box-sizing:border-box;width:100%;padding:10px;font-size:15px;background:${colors.surface};color:${colors.ink}}
#send{width:100%;background:${colors.primary};color:${colors.onPrimary};font-weight:bold;margin-top:12px}
.hide{display:none}
</style></head><body>
<p id="status">Arraste o dedo sobre a avaria para marcar.</p>
<canvas id="c"></canvas>
<div id="pick" class="box hide"><b>Tipo de avaria</b><div class="row" id="types"></div>
<div id="other" class="hide"><textarea id="text" rows="2" placeholder="Especifique a avaria"></textarea><div class="row"><button id="ok">Confirmar</button></div></div>
<button id="cancel">Cancelar</button></div>
<div class="row"><button id="undo">Desfazer</button><button id="clear">Limpar</button></div>
<div id="list"></div>
<button id="send">Registrar vistoria</button>
<script>
(function () {
  var TYPES = ${JSON.stringify(DAMAGE_TYPES)};
  var el = function (id) { return document.getElementById(id) };
  var canvas = el('c'), ctx = canvas.getContext('2d'), image = new Image();
  var marks = [], points = [], pending = null, drawing = false;
  var status = function (value) { el('status').textContent = value };
  var show = function (id, on) { el(id).classList.toggle('hide', !on) };

  function line(context, item, width) {
    if (!item.points.length) return;
    var first = item.points[0];
    context.strokeStyle = '#f5222d'; context.lineWidth = Math.max(4, width * 0.008); context.lineCap = 'round'; context.lineJoin = 'round';
    context.beginPath(); context.moveTo(first.x, first.y);
    item.points.forEach(function (p) { context.lineTo(p.x + 0.1, p.y + 0.1) });
    context.stroke();
    context.fillStyle = '#f5222d'; context.beginPath(); context.arc(first.x, first.y, Math.max(13, width * 0.022), 0, Math.PI * 2); context.fill();
    context.fillStyle = '#fff'; context.font = 'bold ' + Math.max(12, width * 0.022) + 'px sans-serif';
    context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(String(item.id), first.x, first.y);
  }
  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);
    marks.forEach(function (item) { line(ctx, item, canvas.width) });
    if (drawing) line(ctx, { id: marks.length + 1, points: points }, canvas.width);
    if (pending) line(ctx, pending, canvas.width);
  }
  function list() {
    el('list').innerHTML = '';
    marks.forEach(function (item) {
      var row = document.createElement('div'); row.className = 'box';
      row.textContent = 'Avaria nº ' + item.id + ': ' + item.description;
      el('list').appendChild(row);
    });
  }
  function close(message) { pending = null; show('pick', false); show('other', false); render(); list(); status(message) }
  function confirmType(description) { pending.description = description; marks.push(pending); close('Avaria registrada.') }
  function at(event) {
    var rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (pending) return;
    e.preventDefault(); drawing = true; points = [at(e)]; canvas.setPointerCapture(e.pointerId); render();
  });
  canvas.addEventListener('pointermove', function (e) { if (!drawing) return; e.preventDefault(); points.push(at(e)); render() });
  function end() {
    if (!drawing) return;
    drawing = false;
    pending = { id: marks.length + 1, points: points.slice(), description: '' };
    el('text').value = ''; show('pick', true); render(); status('Selecione o tipo da avaria nº ' + pending.id + '.');
    el('pick').scrollIntoView();
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  TYPES.forEach(function (type) {
    var button = document.createElement('button'); button.textContent = type;
    button.onclick = function () { if (type === 'Outros') return show('other', true); confirmType(type) };
    el('types').appendChild(button);
  });
  el('ok').onclick = function () {
    var value = el('text').value.trim();
    if (!value) return status('Especifique a avaria no campo de texto.');
    confirmType('Outros: ' + value);
  };
  el('cancel').onclick = function () { close('Marcação cancelada.') };
  el('undo').onclick = function () { if (!pending) marks.pop(); close('Última marcação desfeita.') };
  el('clear').onclick = function () { marks = []; close('Marcações removidas.') };

  // JPG com as marcações e a legenda embaixo, como o enviado pela página.
  function compose() {
    var out = document.createElement('canvas'), o = out.getContext('2d');
    out.width = image.naturalWidth; out.height = image.naturalHeight;
    o.drawImage(image, 0, 0);
    marks.forEach(function (item) { line(o, item, out.width) });
    var size = Math.max(14, Math.round(out.width * 0.022)), pad = Math.round(size * 0.8), height = Math.round(size * 1.6), lines = [];
    o.font = size + 'px sans-serif';
    marks.forEach(function (item) {
      var current = '';
      (item.id + '. ' + item.description).split(/\\s+/).forEach(function (word) {
        var next = current ? current + ' ' + word : word;
        if (o.measureText(next).width > out.width - pad * 2 && current) { lines.push(current); current = word } else current = next;
      });
      lines.push(current);
    });
    if (lines.length) {
      var footer = pad * 2 + lines.length * height;
      o.fillStyle = 'rgba(255,255,255,0.96)'; o.fillRect(0, out.height - footer, out.width, footer);
      o.fillStyle = '#222'; o.textAlign = 'left'; o.textBaseline = 'top';
      lines.forEach(function (text, i) { o.fillText(text, pad, out.height - footer + pad + i * height) });
    }
    return out.toDataURL('image/jpeg', 0.75);
  }
  el('send').onclick = function () {
    if (pending || drawing) return status('Confirme ou cancele a marcação antes de registrar.');
    window.ReactNativeWebView.postMessage(JSON.stringify({ image: compose(), marks: marks.length }));
  };

  image.onload = function () { canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; render() };
  image.src = ${JSON.stringify(photo)};
})();
</script></body></html>`
}
