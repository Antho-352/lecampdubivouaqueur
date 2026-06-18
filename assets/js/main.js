/* =============================================================================
   Le Camp du Bivouaqueur — Script principal
   ============================================================================= */

/* --- Menu mobile ------------------------------------------------------------- */
(function () {
  const toggle = document.getElementById('nav-toggle');
  const nav    = document.getElementById('main-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', function () {
    const expanded = this.getAttribute('aria-expanded') === 'true';
    this.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('is-open', !expanded);
    document.body.style.overflow = !expanded ? 'hidden' : '';
  });

  // Fermer le menu si on clique sur un lien
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      toggle.setAttribute('aria-expanded', 'false');
      nav.classList.remove('is-open');
      document.body.style.overflow = '';
    });
  });
})();

/* --- Chargement des articles depuis l'API WordPress ------------------------- */
(function () {
  const grid = document.getElementById('articles-grid');
  if (!grid) return;

  // Catégories WordPress (IDs récupérés depuis l'API)
  const CATEGORIES = {
    17: { label: 'Voyage',        slug: 'cat-voyage'  },
    18: { label: 'Sport & Bien-être', slug: 'cat-sport' },
    19: { label: 'Immobilier',    slug: 'cat-immo'    },
    1:  { label: 'Actualités',    slug: 'cat-actu'    },
  };

  const API_URL = '/wp-json/wp/v2/posts?per_page=6&_embed&_fields=id,title,link,date,categories,_links,_embedded';

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  function getCategoryInfo(categoryIds) {
    for (const id of categoryIds) {
      if (CATEGORIES[id]) return CATEGORIES[id];
    }
    return { label: 'Article', slug: '' };
  }

  function getFeaturedImageUrl(post) {
    try {
      return post._embedded['wp:featuredmedia'][0].source_url;
    } catch {
      return null;
    }
  }

  function renderCard(post) {
    const cat     = getCategoryInfo(post.categories || []);
    const imgUrl  = getFeaturedImageUrl(post);
    const imgHtml = imgUrl
      ? `<img class="article-card-img" src="${imgUrl}" alt="" loading="lazy">`
      : `<div class="article-card-img-placeholder"></div>`;

    return `
      <article class="article-card">
        <a href="${post.link}" aria-label="${post.title.rendered}">
          ${imgHtml}
        </a>
        <div class="article-card-body">
          <div class="article-card-meta">
            <span class="article-card-cat ${cat.slug}">${cat.label}</span>
            <time class="article-card-date" datetime="${post.date}">${formatDate(post.date)}</time>
          </div>
          <h3><a href="${post.link}">${post.title.rendered}</a></h3>
          <a href="${post.link}" class="article-card-more">Lire l'article →</a>
        </div>
      </article>`;
  }

  fetch(API_URL)
    .then(function (res) {
      if (!res.ok) throw new Error('Erreur API');
      return res.json();
    })
    .then(function (posts) {
      if (!posts.length) {
        grid.innerHTML = '<p style="color:var(--color-gray);text-align:center;grid-column:1/-1">Aucun article trouvé.</p>';
        return;
      }
      grid.innerHTML = posts.map(renderCard).join('');
    })
    .catch(function () {
      // En cas d'erreur, on masque la section discrètement
      const section = document.getElementById('recent-articles');
      if (section) section.style.display = 'none';
    });
})();
