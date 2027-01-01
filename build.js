// node build.js  ->  dist/editor.html (eine Datei, enthält den Player)
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8').replace(/\r\n/g, '\n');
const inline = js => js.replace(/<\/(script)/gi, '<\\/$1');
const json = v => JSON.stringify(v).replace(/</g, '\\u003c');

function player() {
  return ['var GAME=' + json({ css: read('player/theme.css') + read('player/game.css'), qmCss: read('player/theme.css') + read('player/quizmaster.css'), html: read('player/game.html') }) + ';',
    read('player/render.js'), read('player/game.js'), read('player/fragearten.js'), read('shared/icons.js'), read('player/extras.js'), read('player/quizmaster.js')].join('\n;\n');
}

function build() {
  const out = path.join(__dirname, 'dist');
  fs.mkdirSync(out, { recursive: true });
  const parts = {
    CSS: read('player/theme.css') + read('editor/editor.css'),
    ICONS: inline(read('shared/icons.js')),
    DATA: 'window.PLAYER_JS=' + json(player()) + ';\nwindow.DEMO=' + json(JSON.parse(read('demo.json'))) + ';',
    STORE: inline(read('editor/store.js')),
    EDITOR: inline(read('editor/editor.js')),
  };
  const html = read('editor/editor.html').replace(/\/\*%(\w+)%\*\//g, (m, k) => parts[k]);
  fs.writeFileSync(path.join(out, 'editor.html'), html);
  return path.join(out, 'editor.html');
}

module.exports = { player, build, inline, json };
if (require.main === module) console.log('gebaut:', build());
