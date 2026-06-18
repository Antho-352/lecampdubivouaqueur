/* =============================================================================
   Le Camp du Bivouaqueur — Liste nationale des campings classés
   Source : Atout France via data.gouv.fr
   URL    : https://www.data.gouv.fr/api/1/datasets/r/3ce290bf-07ec-4d63-b12b-d0496193a535
   Filtre : TYPOLOGIE ÉTABLISSEMENT === "CAMPING" uniquement
   ============================================================================= */

(function () {
  'use strict';

  var CSV_URL = 'https://data.classement.atout-france.fr/static/exportHebergementsClasses/hebergements_classes.csv';

  /* --- Départements français ------------------------------------------------ */
  var DEPARTMENTS = {
    '01':'Ain','02':'Aisne','03':'Allier','04':'Alpes-de-Haute-Provence',
    '05':'Hautes-Alpes','06':'Alpes-Maritimes','07':'Ardèche','08':'Ardennes',
    '09':'Ariège','10':'Aube','11':'Aude','12':'Aveyron',
    '13':'Bouches-du-Rhône','14':'Calvados','15':'Cantal','16':'Charente',
    '17':'Charente-Maritime','18':'Cher','19':'Corrèze',
    '2A':'Corse-du-Sud','2B':'Haute-Corse',
    '21':"Côte-d'Or",'22':"Côtes-d'Armor",'23':'Creuse',
    '24':'Dordogne','25':'Doubs','26':'Drôme','27':'Eure',
    '28':'Eure-et-Loir','29':'Finistère','30':'Gard','31':'Haute-Garonne',
    '32':'Gers','33':'Gironde','34':'Hérault','35':'Ille-et-Vilaine',
    '36':'Indre','37':'Indre-et-Loire','38':'Isère','39':'Jura',
    '40':'Landes','41':'Loir-et-Cher','42':'Loire','43':'Haute-Loire',
    '44':'Loire-Atlantique','45':'Loiret','46':'Lot','47':'Lot-et-Garonne',
    '48':'Lozère','49':'Maine-et-Loire','50':'Manche','51':'Marne',
    '52':'Haute-Marne','53':'Mayenne','54':'Meurthe-et-Moselle','55':'Meuse',
    '56':'Morbihan','57':'Moselle','58':'Nièvre','59':'Nord',
    '60':'Oise','61':'Orne','62':'Pas-de-Calais','63':'Puy-de-Dôme',
    '64':'Pyrénées-Atlantiques','65':'Hautes-Pyrénées','66':'Pyrénées-Orientales',
    '67':'Bas-Rhin','68':'Haut-Rhin','69':'Rhône','70':'Haute-Saône',
    '71':'Saône-et-Loire','72':'Sarthe','73':'Savoie','74':'Haute-Savoie',
    '75':'Paris','76':'Seine-Maritime','77':'Seine-et-Marne','78':'Yvelines',
    '79':'Deux-Sèvres','80':'Somme','81':'Tarn','82':'Tarn-et-Garonne',
    '83':'Var','84':'Vaucluse','85':'Vendée','86':'Vienne','87':'Haute-Vienne',
    '88':'Vosges','89':'Yonne','90':'Territoire de Belfort',
    '91':'Essonne','92':'Hauts-de-Seine','93':'Seine-Saint-Denis',
    '94':'Val-de-Marne','95':"Val-d'Oise",
    '971':'Guadeloupe','972':'Martinique','973':'Guyane','974':'La Réunion','976':'Mayotte'
  };

  /* --- Parseur CSV robuste -------------------------------------------------- */
  function parseCSV(text) {
    var lines = text.split(/\r?\n/);
    if (!lines.length) return [];

    // Détection du séparateur (;  ou  ,)
    var header0 = lines[0];
    var sep = (header0.split(';').length > header0.split(',').length) ? ';' : ',';

    var headers = splitLine(header0, sep).map(function (h) { return h.trim(); });
    var rows    = [];

    for (var i = 1; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var values = splitLine(line, sep);
      var row    = {};
      headers.forEach(function (h, idx) {
        row[h] = (values[idx] || '').trim();
      });
      rows.push(row);
    }
    return rows;
  }

  // Découpe une ligne CSV en respectant les guillemets
  function splitLine(line, sep) {
    var result  = [];
    var current = '';
    var inQuote = false;

    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') {
        if (inQuote && line[i + 1] === '"') { current += '"'; i++; }
        else { inQuote = !inQuote; }
      } else if (ch === sep && !inQuote) {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  }

  /* --- Département depuis le code postal ------------------------------------ */
  function getDept(cp) {
    if (!cp) return 'XX';
    cp = String(cp).replace(/\s/g, '').toUpperCase();

    // DOM-TOM (971–976)
    if (/^97[1-6]/.test(cp)) return cp.substring(0, 3);
    // Corse (2A / 2B)
    if (/^20[012]/.test(cp)) {
      var n = parseInt(cp.substring(0, 3), 10);
      return n <= 200 ? '2A' : (n <= 202 ? '2A' : '2B');
    }
    if (/^201/.test(cp)) return '2A';
    if (/^202/.test(cp)) return '2B';
    // Métropole
    return cp.substring(0, 2);
  }

  /* --- Étoiles -------------------------------------------------------------- */
  function getStarCount(classement) {
    var m = (classement || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function renderStars(n) {
    var s = '';
    for (var i = 0; i < 5; i++) {
      s += '<span class="star ' + (i < n ? 'full' : 'empty') + '">' + (i < n ? '&#9733;' : '&#9734;') + '</span>';
    }
    return s;
  }

  /* --- Rendu de la liste ---------------------------------------------------- */
  function render(campings) {
    var listEl   = document.getElementById('france-campings-list');
    var countEl  = document.getElementById('france-campings-count');
    var filterEl = document.getElementById('france-dep-filter');
    var searchEl = document.getElementById('france-search');

    if (!listEl) return;

    if (countEl) countEl.textContent = campings.length;

    // Regroupement par département
    var byDep = {};
    campings.forEach(function (c) {
      var dep = getDept(c['CODE POSTAL']);
      if (!byDep[dep]) byDep[dep] = [];
      byDep[dep].push(c);
    });

    // Filtre département
    if (filterEl) {
      var sorted = Object.keys(byDep).sort(function (a, b) {
        return (DEPARTMENTS[a] || a).localeCompare(DEPARTMENTS[b] || b);
      });
      sorted.forEach(function (dep) {
        var opt = document.createElement('option');
        opt.value       = dep;
        opt.textContent = (DEPARTMENTS[dep] || dep) + ' (' + byDep[dep].length + ')';
        filterEl.appendChild(opt);
      });
    }

    function renderDep(dep, items, query) {
      query = (query || '').toLowerCase();
      var filtered = query
        ? items.filter(function (c) {
            return (c['NOM COMMERCIAL'] || '').toLowerCase().includes(query) ||
                   (c['COMMUNE'] || '').toLowerCase().includes(query);
          })
        : items;

      if (!filtered.length) return '';

      var sorted = filtered.slice().sort(function (a, b) {
        return getStarCount(b['CLASSEMENT']) - getStarCount(a['CLASSEMENT']);
      });

      return '<section class="dep-section" id="france-dep-' + dep + '">' +
        '<h3 class="dep-title">' +
          '<span class="dep-num">' + dep + '</span>' +
          (DEPARTMENTS[dep] || dep) +
          '<span class="dep-count">' + filtered.length + ' camping' + (filtered.length > 1 ? 's' : '') + '</span>' +
        '</h3>' +
        '<div class="campings-grid">' +
          sorted.map(function (c) {
            var stars = getStarCount(c['CLASSEMENT']);
            var ems   = c['NOMBRE D\'EMPLACEMENTS'];
            return '<article class="camping-card">' +
              '<div class="camping-card-head">' +
                '<h4>' + (c['NOM COMMERCIAL'] || 'Camping') + '</h4>' +
                '<div class="camping-stars">' + renderStars(stars) + '</div>' +
              '</div>' +
              '<div class="camping-card-body">' +
                (c['ADRESSE'] ? '<p class="camping-address">' + c['ADRESSE'] + '</p>' : '') +
                '<p class="camping-city">' + (c['CODE POSTAL'] || '') + ' ' + (c['COMMUNE'] || '') + '</p>' +
                (ems ? '<p class="camping-spots">' + ems + ' emplacement' + (parseInt(ems) > 1 ? 's' : '') + '</p>' : '') +
              '</div>' +
              (c['SITE INTERNET']
                ? '<a href="' + c['SITE INTERNET'] + '" class="camping-link" target="_blank" rel="nofollow noopener">Voir le camping</a>'
                : '') +
            '</article>';
          }).join('') +
        '</div>' +
      '</section>';
    }

    function renderAll(depFilter, query) {
      var deps = depFilter
        ? [depFilter]
        : Object.keys(byDep).sort(function (a, b) {
            return (DEPARTMENTS[a] || a).localeCompare(DEPARTMENTS[b] || b);
          });

      listEl.innerHTML = deps.map(function (dep) {
        return renderDep(dep, byDep[dep], query);
      }).join('') || '<p class="no-results">Aucun camping trouvé.</p>';
    }

    // Événements
    var currentDep   = '';
    var currentQuery = '';

    if (filterEl) {
      filterEl.addEventListener('change', function () {
        currentDep = this.value;
        renderAll(currentDep, currentQuery);
      });
    }
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        currentQuery = this.value;
        renderAll(currentDep, currentQuery);
      });
    }

    renderAll('', '');
  }

  /* --- Chargement ----------------------------------------------------------- */
  var loaderEl = document.getElementById('france-loader');
  var listEl   = document.getElementById('france-campings-list');
  if (!listEl) return;

  // Essai UTF-8 puis Latin-1 si les caractères français sont corrompus
  function fetchAndDecode(encoding) {
    return fetch(CSV_URL)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then(function (buf) {
        return new TextDecoder(encoding || 'utf-8').decode(buf);
      });
  }

  fetchAndDecode('utf-8')
    .then(function (text) {
      // Détection rapide de mauvais encodage (é en UTF-8 = 0xC3 0xA9)
      if (text.indexOf('\uFFFD') > -1 || text.indexOf('Ã') > -1) {
        return fetchAndDecode('iso-8859-1');
      }
      return text;
    })
    .then(function (text) {
      var all      = parseCSV(text);
      var campings = all.filter(function (r) {
        return (r['TYPOLOGIE ÉTABLISSEMENT'] || '').trim().toUpperCase() === 'CAMPING';
      });

      if (!campings.length) throw new Error('Aucun camping dans le dataset');

      if (loaderEl) loaderEl.style.display = 'none';
      render(campings);
    })
    .catch(function (err) {
      console.error('Campings France error:', err);
      if (loaderEl) {
        loaderEl.innerHTML =
          '<p>Impossible de charger les données nationales. ' +
          '<a href="https://www.data.gouv.fr/fr/datasets/r/3ce290bf-07ec-4d63-b12b-d0496193a535" target="_blank" rel="noopener">Télécharger le fichier source</a></p>';
      }
    });

})();
