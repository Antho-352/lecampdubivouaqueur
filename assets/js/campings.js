/* =============================================================================
   Le Camp du Bivouaqueur — Carte des campings (Île-de-France)
   Source : data.gouv.fr / OpenDataSoft – data.iledefrance.fr
   ============================================================================= */

(function () {
  'use strict';

  /* --- Config --------------------------------------------------------------- */
  var API = 'https://data.iledefrance.fr/api/explore/v2.1/catalog/datasets/' +
            'carte_des_campings_classes/records' +
            '?limit=100' +
            '&select=nom_commercial,commune,dep,classement,adresse,' +
            'code_postal,telephone,site_internet,geo,nombre_d_emplacements';

  var DEPARTMENTS = {
    '75': 'Paris',
    '77': 'Seine-et-Marne',
    '78': 'Yvelines',
    '91': 'Essonne',
    '92': 'Hauts-de-Seine',
    '93': 'Seine-Saint-Denis',
    '94': 'Val-de-Marne',
    '95': "Val-d'Oise"
  };

  var STAR_COLORS = {
    1: '#888888',
    2: '#48762e',
    3: '#2a7ab5',
    4: '#d4820a',
    5: '#b8480a'
  };

  /* --- Utilitaires ---------------------------------------------------------- */
  function getStarCount(classement) {
    if (!classement) return 0;
    var m = classement.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function renderStars(n) {
    var full  = '';
    var empty = '';
    for (var i = 0; i < n; i++)       full  += '<span class="star full">&#9733;</span>';
    for (var j = n; j < 5; j++)       empty += '<span class="star empty">&#9734;</span>';
    return full + empty;
  }

  function parseGeo(geo) {
    if (!geo) return null;
    // v2.1 API : objet {lat, lon}
    if (typeof geo === 'object' && geo.lat) {
      return { lat: geo.lat, lon: geo.lon };
    }
    // Format CSV : "lat,lon"
    if (typeof geo === 'string') {
      var parts = geo.split(',');
      if (parts.length === 2) {
        return { lat: parseFloat(parts[0]), lon: parseFloat(parts[1]) };
      }
    }
    return null;
  }

  function formatPhone(tel) {
    return tel ? tel.replace(/(\d{2})(?=\d)/g, '$1 ').trim() : null;
  }

  /* --- Carte Leaflet -------------------------------------------------------- */
  function initMap(campings) {
    var map = L.map('campings-map', { scrollWheelZoom: false }).setView([48.77, 2.50], 9);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18
    }).addTo(map);

    var byDep = {};

    campings.forEach(function (c) {
      var geo   = parseGeo(c.geo);
      var stars = getStarCount(c.classement);
      var dep   = String(c.dep || '').replace(/^0/, '');

      if (!geo) return;

      // Regroupement par département
      if (!byDep[dep]) byDep[dep] = [];
      byDep[dep].push({ camping: c, stars: stars, lat: geo.lat, lon: geo.lon });

      // Marqueur custom
      var color = STAR_COLORS[stars] || '#888';
      var icon  = L.divIcon({
        className: '',
        html: '<div class="map-dot" style="background:' + color + '">' + stars + '</div>',
        iconSize:   [28, 28],
        iconAnchor: [14, 14],
        popupAnchor:[0, -14]
      });

      // Contenu popup
      var phone = formatPhone(c.telephone);
      var popupHtml =
        '<div class="map-popup">' +
          '<strong>' + (c.nom_commercial || 'Camping') + '</strong>' +
          '<div class="popup-stars">' + renderStars(stars) + '</div>' +
          '<div class="popup-address">' + (c.adresse ? c.adresse + ' — ' : '') + c.commune + '</div>' +
          (phone ? '<div class="popup-tel"><a href="tel:' + c.telephone + '">' + phone + '</a></div>' : '') +
          (c.site_internet ? '<div><a href="' + c.site_internet + '" target="_blank" rel="nofollow noopener">Site officiel</a></div>' : '') +
        '</div>';

      L.marker([geo.lat, geo.lon], { icon: icon }).addTo(map).bindPopup(popupHtml);
    });

    return byDep;
  }

  /* --- Liste par département ------------------------------------------------ */
  function renderList(byDep) {
    var listEl = document.getElementById('campings-list');
    if (!listEl) return;

    // Filtres département
    var filterEl = document.getElementById('dep-filter');
    if (filterEl) {
      Object.keys(byDep).sort().forEach(function (dep) {
        var opt = document.createElement('option');
        opt.value = dep;
        opt.textContent = '(' + dep + ') ' + (DEPARTMENTS[dep] || dep) + ' — ' + byDep[dep].length + ' camping(s)';
        filterEl.appendChild(opt);
      });
      filterEl.addEventListener('change', function () {
        renderDeps(byDep, this.value);
      });
    }

    renderDeps(byDep, '');
  }

  function renderDeps(byDep, activeDep) {
    var listEl = document.getElementById('campings-list');
    var deps   = activeDep ? [activeDep] : Object.keys(byDep).sort();

    listEl.innerHTML = deps.map(function (dep) {
      var items   = byDep[dep].sort(function (a, b) { return b.stars - a.stars; });
      var depName = DEPARTMENTS[dep] || ('Département ' + dep);

      return '<section class="dep-section" id="dep-' + dep + '">' +
        '<h3 class="dep-title">' +
          '<span class="dep-num">' + dep + '</span>' +
          depName +
          '<span class="dep-count">' + items.length + ' camping' + (items.length > 1 ? 's' : '') + '</span>' +
        '</h3>' +
        '<div class="campings-grid">' +
          items.map(function (item) {
            var c   = item.camping;
            var tel = formatPhone(c.telephone);
            var ems = c.nombre_d_emplacements;
            return '<article class="camping-card">' +
              '<div class="camping-card-head">' +
                '<h4>' + (c.nom_commercial || 'Camping') + '</h4>' +
                '<div class="camping-stars">' + renderStars(item.stars) + '</div>' +
              '</div>' +
              '<div class="camping-card-body">' +
                (c.adresse ? '<p class="camping-address">' + c.adresse + '</p>' : '') +
                '<p class="camping-city">' + (c.code_postal || '') + ' ' + (c.commune || '') + '</p>' +
                (ems ? '<p class="camping-spots">' + ems + ' emplacement' + (ems > 1 ? 's' : '') + '</p>' : '') +
                (tel ? '<a href="tel:' + c.telephone + '" class="camping-tel">' + tel + '</a>' : '') +
              '</div>' +
              (c.site_internet
                ? '<a href="' + c.site_internet + '" class="camping-link" target="_blank" rel="nofollow noopener">Voir le camping</a>'
                : '') +
            '</article>';
          }).join('') +
        '</div>' +
      '</section>';
    }).join('');
  }

  /* --- Filtres étoiles ------------------------------------------------------ */
  function initStarFilters(campings) {
    document.querySelectorAll('.filter-star').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = this.dataset.star;
        document.querySelectorAll('.filter-star').forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');

        var filtered = val === 'all'
          ? campings
          : campings.filter(function (c) { return getStarCount(c.classement) === parseInt(val); });

        var byDep = groupByDep(filtered);
        renderList(byDep);
      });
    });
  }

  function groupByDep(campings) {
    var result = {};
    campings.forEach(function (c) {
      var dep   = String(c.dep || '').replace(/^0/, '');
      var geo   = parseGeo(c.geo);
      var stars = getStarCount(c.classement);
      if (!result[dep]) result[dep] = [];
      result[dep].push({ camping: c, stars: stars, lat: geo ? geo.lat : 0, lon: geo ? geo.lon : 0 });
    });
    return result;
  }

  /* --- Init principal ------------------------------------------------------- */
  var mapEl = document.getElementById('campings-map');
  if (!mapEl) return;

  // Indicateur de chargement
  var loader = document.getElementById('campings-loader');

  fetch(API)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      var campings = data.results || data.records || [];
      if (!campings.length) throw new Error('Dataset vide');

      if (loader) loader.style.display = 'none';

      var byDep = initMap(campings);
      renderList(byDep);
      initStarFilters(campings);

      // Stats
      var statsEl = document.getElementById('campings-count');
      if (statsEl) statsEl.textContent = campings.length;
    })
    .catch(function (err) {
      console.error('Campings map error:', err);
      if (loader) {
        loader.innerHTML = '<p>Impossible de charger les données. <a href="https://www.data.gouv.fr/datasets/carte-des-campings-classes-idf" target="_blank" rel="noopener">Consulter la source</a></p>';
      }
    });

})();
