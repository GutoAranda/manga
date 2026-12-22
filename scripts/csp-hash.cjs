// Hash dos scripts em linha de web/index.html, para a política de conteúdo (script-src).
// Uso: node scripts/csp-hash.cjs           mostra os hashes e diz se a política está em dia
//      node scripts/csp-hash.cjs --gravar  reescreve a lista de hashes na política
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const file = path.join(__dirname, '..', 'web', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/);
if (!csp) { console.error('Política de conteúdo não encontrada em web/index.html.'); process.exit(1); }
const want = csp[1].replace(/script-src 'self'[^;]*/, `script-src 'self' ${hashes.join(' ')}`);
if (process.argv.includes('--gravar')) { fs.writeFileSync(file, html.replace(csp[1], want)); console.log(`${hashes.length} hashes gravados.`); } else { console.log(hashes.join('\n')); if (want !== csp[1]) { console.error('A política está desatualizada: rode com --gravar.'); process.exit(1); } console.log('Política em dia.'); }
