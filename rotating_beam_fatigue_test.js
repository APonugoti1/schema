window.JSONEditor.defaults.callbacks.autocomplete = {
    'search_deposition': function (editor, input) {
        if (input.length < 3) {
            return [];
        }

        return restRequest({
            url: 'deposition',
            method: 'GET',
            data: {
                q: input,
                limit: 10
            }
        })
    },
    'render_deposition': function (editor, result, props) {
        try {
            const localId = result.metadata.alternateIdentifiers.find(
                (id) => id.alternateIdentifierType.toLowerCase() === 'local'
            );
            return `<li ${props}> ${result.igsn} (localId: ${localId.alternateIdentifier})</li>`;
        } catch (e) {
            return `<li ${props}> ${result.igsn} (title: ${result.metadata.titles[0]['title']})</li>`;
        }
    },
    'get_deposition_value': function (editor, result) {
        return `${result.igsn}`;
    }
};

Handlebars.registerHelper('ksiToMpa', function (stressAmplitudeKsi) {
    const ksi = parseFloat(stressAmplitudeKsi);
    if (isNaN(ksi)) {
        return '';
    }

    return (ksi * 6.894757293168361).toFixed(2);
});

// Small synchronous, deterministic hash (FNV-1a, 32-bit) rendered as base36.
// Same as in heat_treatment.js; Web Crypto's digest is async and can't be used
// inside a synchronous template helper.
function shortHash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36).padStart(6, '0');
}

// RBF-<IGSN>-<hash>. The hash covers the diameter and every measurement of
// every test, so the same data for the same sample always gives the same ID
// (duplicates are caught), while any difference gives a distinct one.
Handlebars.registerHelper('rbfId', function (igsn, diameter, tests) {
    if (!igsn) {
        return '';
    }

    const norm = (value) => (value === undefined || value === null ? '' : `${value}`.trim());
    const canonTest = (t) => [
        t.testLocation,
        t.machine,
        t.testNumber,
        t.testDate,
        t.frequencyHz,
        t.stressAmplitudeKsi,
        t.rRatio,
        t.cyclesToFailure,
        t.runout
    ].map(norm).join('|');

    const list = Array.isArray(tests) ? tests : [];
    const canonical = [norm(diameter)].concat(list.map(canonTest)).join('||');

    return `RBF-${igsn}-${shortHash(canonical)}`;
});
