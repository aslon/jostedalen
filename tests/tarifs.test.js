// Tests du rendu du tableau des tarifs (js/tarifs.js) et du format de data/tarifs.json.
// Lancer : node --test tests/*.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'js/tarifs.js'), 'utf8');

const LABELS = {
    'data-source': '/data/tarifs.json',
    'data-label-from': 'du',
    'data-label-day': 'samedi',
    'data-label-reserved': 'réservé',
    'data-label-note': 'Tarif',
    'data-label-book-msg': 'Réserver du {start} au {end}',
    'data-label-footnote': '',
    'data-label-to': 'au',
    'data-label-email-subject': 'Demande du {start} au {end}',
    'data-label-email-body': 'Bonjour {start} {end}',
    'data-label-range': 'Tarifs de {min} à {max} / semaine',
    'data-label-range-contact': 'Nous contacter',
    'data-label-range-msg': 'Infos saison {season}',
    'data-label-range-email-subject': 'Demande {season}',
    'data-label-comment-option': 'Option en cours',
};

// Exécute tarifs.js avec un DOM minimal et renvoie le HTML produit.
async function render(data) {
    const container = {
        innerHTML: '',
        getAttribute: (name) => (name in LABELS ? LABELS[name] : null),
        insertAdjacentHTML() {},
        querySelectorAll: () => [],
    };
    let done;
    const finished = new Promise((r) => { done = r; });
    const context = {
        document: {
            getElementById: () => container,
            documentElement: { lang: 'fr' },
        },
        window: {},
        console,
        encodeURIComponent,
        fetch: () => Promise.resolve({ json: () => data }),
    };
    vm.runInNewContext(SCRIPT, context);
    // Laisse les promesses de fetch se résoudre
    setImmediate(done);
    await finished;
    return container.innerHTML;
}

const season = (extra) => Object.assign({ name: { fr: 'HIVER TEST' } }, extra);

test('price_range affiche une ligne de fourchette de prix', async () => {
    const html = await render({ seasons: [season({ price_range: [1990, 6390], weeks: [] })] });
    assert.match(html, /class="tarif-range"/);
    assert.match(html, /Tarifs de 1\.990 € à 6\.390 € \/ semaine/);
    assert.doesNotMatch(html, /tarif-reserved/);
});

test('price_range affiche Nous contacter + boutons avec message de saison', async () => {
    const html = await render({ seasons: [season({ price_range: [1990, 2990] })] });
    assert.match(html, /class="tarif-range-contact">Nous contacter</);
    assert.match(html, /wa\.me\/\?text=Infos%20saison%20HIVER%20TEST/);
    assert.match(html, /sms:\+&body=Infos%20saison%20HIVER%20TEST/);
    assert.match(html, /data-es="Demande%20HIVER%20TEST"/);
});

test('price_range fonctionne sans clé weeks', async () => {
    const html = await render({ seasons: [season({ price_range: [1990, 6390] })] });
    assert.match(html, /tarif-range/);
});

test('sans price_range, pas de ligne de fourchette', async () => {
    const html = await render({ seasons: [season({ weeks: [['2027-06-05', '2027-06-12', 3590]] })] });
    assert.doesNotMatch(html, /tarif-range/);
    assert.match(html, /3\.590 €/);
});

test('semaine à null = réservée (cadenas, sans boutons de contact)', async () => {
    const html = await render({ seasons: [season({ weeks: [['2027-06-05', '2027-06-12', null]] })] });
    assert.match(html, /tr class="tarif-reserved"/);
    assert.match(html, /bi-lock-fill/);
    assert.doesNotMatch(html, /wa\.me/);
});

test('data/tarifs.json respecte le format attendu', () => {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tarifs.json'), 'utf8'));
    const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
    const isPrice = (p) => p === null || typeof p === 'number';
    data.seasons.forEach((s) => {
        assert.ok(s.name && s.name.fr, 'nom FR manquant');
        const weeks = s.weeks || [];
        assert.ok(weeks.length > 0 || s.price_range, `${s.name.fr} : ni semaines ni price_range`);
        if (s.price_range) {
            assert.strictEqual(s.price_range.length, 2);
            assert.ok(s.price_range.every((p) => typeof p === 'number'));
            assert.ok(s.price_range[0] <= s.price_range[1], 'price_range min > max');
        }
        weeks.forEach((w) => {
            assert.ok(isDate(w[0]) && isDate(w[1]), `dates invalides : ${w}`);
            assert.ok(w[0] < w[1], `date fin avant date début : ${w}`);
            assert.ok(isPrice(w[2]), `prix invalide (texte ?) : ${w}`);
            if (w.length > 3) assert.ok(isPrice(w[3]), `promo invalide : ${w}`);
        });
    });
});
