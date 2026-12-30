/* app/ → dist/ (what gets hosted, with the offline list filled in) and preview/index.html (Money manager as one page, for trying it). */
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
const at = p => new URL('../' + p, import.meta.url), read = f => readFileSync(at('app/money/' + f), 'utf8');
rmSync(at('dist'), { recursive: true, force: true }); cpSync(at('app'), at('dist'), { recursive: true });
const files = readdirSync(at('app'), { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => (f.parentPath + '/' + f.name).replace(at('app').pathname + '/', '')).filter(f => f !== 'sw.js' && !f.endsWith('.txt')).sort();
const hash = createHash('sha256'); for (const f of [...files, 'sw.js']) hash.update(f).update(readFileSync(at('app/' + f)));
const version = hash.digest('hex').slice(0, 10);
writeFileSync(at('dist/sw.js'), readFileSync(at('app/sw.js'), 'utf8').replace("VERSION = 'dev', FILES = []", `VERSION = '${version}', FILES = ${JSON.stringify(['./', './money/', ...files.map(f => './' + f)])}`));
const url = f => `data:font/woff2;base64,${readFileSync(at('app/' + f)).toString('base64')}`;
const css = read('app.css').replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_, f) => `url(${url(f)})`);
const strip = s => s.replace(/^import [\s\S]*?;$/gm, '').replace(/^export (?=(async )?(const|let|function))/gm, '');
const scope = (name, src, out) => `const ${name} = await (async () => {\n${strip(src)}\nreturn { ${out} };\n})();`;
const names = s => [...s.matchAll(/^export (?:async )?(?:const|function) (\w+)/gm)].map(m => m[1]);
const core = read('core.js'), store = read('store.js');
const js = `globalThis.MONEY_PREVIEW = true;\n${scope('core', core, names(core).join(', '))}\nconst { ${names(core).join(', ')} } = core;\n`
  + scope('store', store, names(store).join(', ') + ', get durable() { return durable; }') + `\n${strip(read('example.js'))}\n` + strip(read('app.js'));
if (js.includes('</script')) throw new Error('The preview script would end early');
let html = read('index.html').replace(/<meta http-equiv[^>]*>\n/, '').replace(/<link rel="manifest".*\n/, '').replace(', viewport-fit=cover', '').replace(',viewport-fit=cover', '').replace(/<meta name="robots"[^>]*>/, '')
  .replace('<title>Money manager</title>', '<title>Money manager preview</title>\n<meta name="claude:search" content="A working preview of a simple personal money tracker. Add accounts and entries, or load made-up example data, then see what is in your accounts and what is really yours, who owes whom, and reports by month, family member and trip, including where the money went. Plain white with one pink accent and a piggy bank. Also known as a budget app or expense tracker.">')
  .replace('<link rel="stylesheet" href="app.css">', () => `<style>${css}</style>`).replace('<script type="module" src="app.js"></script>', () => `<script type="module">\n${js}\n</script>`);
mkdirSync(at('preview'), { recursive: true }); writeFileSync(at('preview/index.html'), html);
console.log(`Built version ${version}, ${files.length} files`);
