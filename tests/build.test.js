// Vérifie le cache busting du bundle JS dans les pages générées par build.py.
// Lancer : node --test tests/*.test.js (après python3 build.py)
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');

test('les pages référencent app.min.js avec la version = hash du bundle', () => {
    const bundle = fs.readFileSync(path.join(ROOT, 'js/app.min.js'));
    const version = crypto.createHash('sha256').update(bundle).digest('hex').slice(0, 8);
    ['index.html', 'en/index.html', 'nl/index.html', 'de/index.html', 'it/index.html', 'es/index.html'].forEach((page) => {
        const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
        assert.ok(
            html.includes(`src="/js/app.min.js?v=${version}"`),
            `${page} : version absente ou obsolète (relancer python3 build.py)`
        );
    });
});
