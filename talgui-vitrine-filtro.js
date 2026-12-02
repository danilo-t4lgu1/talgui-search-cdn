/*!
 * Talgui Storefront Strategic Filter Vitrine Engine v1.0.0 (talgui-vitrine-filtro.js)
 * Contrato: window.TG_VF_CTX (tg-vitrine-filtro.js.tpl @ tema Morelia)
 * Zero credenciais / Zero innerHTML não confiável — Reordena apenas nós nativos .js-item-product do tema.
 */
(function () {
  'use strict';

  var w = window;
  var d = document;
  var ctx = w.TG_VF_CTX;
  if (!ctx || typeof ctx.liberar !== 'function') return;
  if (w.__TG_VF_EXECUTED__) {
    ctx.liberar();
    return;
  }
  w.__TG_VF_EXECUTED__ = true;

  var tStart = Date.now();
  var off = typeof ctx.off === 'function' ? ctx.off : function () { ctx.liberar(); };

  var COLOR_ANALOGOUS = {
    'Amarelo': ['Bege', 'Off White', 'Marrom', 'Laranja'],
    'Azul': ['Off White', 'Cinza', 'Preto', 'Roxo/Lilás'],
    'Verde': ['Bege', 'Off White', 'Marrom', 'Azul'],
    'Rosa': ['Vermelho/Vinho', 'Off White', 'Bege', 'Roxo/Lilás'],
    'Vermelho/Vinho': ['Rosa', 'Marrom', 'Preto', 'Roxo/Lilás'],
    'Marrom': ['Bege', 'Amarelo', 'Off White', 'Vermelho/Vinho'],
    'Bege': ['Marrom', 'Off White', 'Amarelo', 'Verde'],
    'Off White': ['Bege', 'Preto', 'Azul', 'Cinza'],
    'Preto': ['Cinza', 'Off White', 'Vermelho/Vinho', 'Azul'],
    'Cinza': ['Preto', 'Off White', 'Azul', 'Roxo/Lilás'],
    'Laranja': ['Amarelo', 'Vermelho/Vinho', 'Marrom', 'Bege'],
    'Roxo/Lilás': ['Rosa', 'Azul', 'Preto', 'Vermelho/Vinho']
  };

  function isTopGroup(g) {
    return g === 'Blusas' || g === 'Croppeds' || g === 'Corsets' || g === 'Regatas' || g === 'Camisas' || g === 'Bodies' || g === 'Coletes' || g === 'Blazers';
  }

  function isBottomGroup(g) {
    return g === 'Calças' || g === 'Calça Jeans' || g === 'Calça Alfaiataria' || g === 'Calça' || g === 'Saias' || g === 'Shorts';
  }

  function silhouetteScore(g1, g2) {
    if (!g1 || !g2) return 0.5;
    if (g1 === g2) return 2;
    if ((isTopGroup(g1) && isBottomGroup(g2)) || (isBottomGroup(g1) && isTopGroup(g2))) return 1.5;
    if (g1.indexOf('Vestido') === 0 && g2.indexOf('Vestido') === 0) return 1.2;
    return 0.3;
  }

  function fallbackMetaFromCard(cardEl, idx) {
    var titleEl = cardEl.querySelector('.js-item-name, [aria-label], img[alt]');
    var name = '';
    if (titleEl) {
      name = titleEl.getAttribute('aria-label') || titleEl.getAttribute('alt') || titleEl.textContent || '';
    }
    var n = String(name).trim().toLowerCase();
    var color = 'Outros';
    if (/preta|preto|black/.test(n)) color = 'Preto';
    else if (/off[\s-]?white|branca|branco|cru|p[eé]rola/.test(n)) color = 'Off White';
    else if (/mostarda|amarel|manteiga|lima|dourad/.test(n)) color = 'Amarelo';
    else if (/azul|marinho|celeste|jeans|denim|petr[oó]leo/.test(n)) color = 'Azul';
    else if (/verde|militar|menta|oliva|pistache|esmeralda/.test(n)) color = 'Verde';
    else if (/rosa|pink|f[uú]csia|magenta|ros[eê]|coral/.test(n)) color = 'Rosa';
    else if (/vermelh|vinho|bord[oô]|marsala|cereja|terracota/.test(n)) color = 'Vermelho/Vinho';
    else if (/marrom|chocolate|caf[eé]|caramelo|camel|tabaco|on[cç]a|animal print/.test(n)) color = 'Marrom';
    else if (/bege|areia|nude|caqui|champagne|aveia|fendi/.test(n)) color = 'Bege';
    else if (/cinza|chumbo|mescla|prata/.test(n)) color = 'Cinza';
    else if (/laranja|tangerina|p[eê]ssego/.test(n)) color = 'Laranja';
    else if (/lil[aá]s|roxo|roxa|lavanda|violeta|ameixa/.test(n)) color = 'Roxo/Lilás';

    // Inspecionar data-variants se existir no card para contar tamanhos com stock > 0
    var activeSizes = 3;
    var coreIntact = 1;
    var cont = cardEl.querySelector('[data-variants]');
    if (cont) {
      try {
        var vars = JSON.parse(cont.getAttribute('data-variants') || '[]');
        var szSet = {};
        for (var i = 0; i < vars.length; i++) {
          if ((Number(vars[i].stock) || 0) > 0 && vars[i].available !== false) {
            var opt = String(vars[i].option1 || vars[i].option0 || '').toUpperCase().trim();
            if (opt) szSet[opt] = true;
          }
        }
        var szKeys = Object.keys(szSet);
        activeSizes = szKeys.length;
        var hasNum = szKeys.some(function (s) { return /^(34|36|38|40|42|44|46)$/.test(s); });
        coreIntact = hasNum
          ? (szSet['38'] && szSet['40'] ? 1 : 0)
          : (szSet['M'] && (szSet['P'] || szSet['G']) ? 1 : 0);
      } catch (_) {}
    }

    var words = n.split(/\s+/);
    var bm = words.slice(0, 2).join(' ');
    var baseScore = activeSizes * 32 + (coreIntact ? 35 : 0) + Math.max(0, 40 - idx);
    return {
      c: color,
      g: 'Geral',
      bm: bm,
      sz: activeSizes,
      ci: coreIntact,
      r: idx < 12 ? 1 : 0,
      hs: baseScore,
      ds: baseScore,
      os: baseScore
    };
  }

  function pairAndInterleaveTier(entries, isOutlet) {
    if (entries.length <= 1) return entries.slice();

    var byColor = {};
    for (var i = 0; i < entries.length; i++) {
      var col = entries[i].m.c || 'Outros';
      if (!byColor[col]) byColor[col] = [];
      byColor[col].push(entries[i]);
    }

    var candidatePairs = [];
    var leftovers = [];

    function leadMetric(e) {
      return isOutlet ? e.m.os : e.m.hs;
    }

    function buildPair(a, b, isTrueContrast) {
      var aHero = a.m.r === 1;
      var bHero = b.m.r === 1;
      var aFirst = (aHero !== bHero)
        ? aHero
        : (leadMetric(a) !== leadMetric(b) ? leadMetric(a) > leadMetric(b) : a.origIdx <= b.origIdx);
      var left = aFirst ? a : b;
      var right = aFirst ? b : a;

      var minSz = Math.min(left.m.sz, right.m.sz);
      var sumSz = left.m.sz + right.m.sz;
      var sameColor = left.m.c === right.m.c;
      var fullGradeBonus = minSz >= 6 ? 380 : (minSz === 5 ? 260 : (minSz === 4 ? 75 : 0));
      var coreBonus = (left.m.ci && right.m.ci) ? 65 : 0;
      var contrastBonus = isTrueContrast ? 150 : 0;
      var silhBonus = silhouetteScore(left.m.g, right.m.g) * 40;
      var distinctBonus = (left.m.bm && right.m.bm && left.m.bm !== right.m.bm) ? 55 : -75;
      var crossColorPen = sameColor ? 0 : -550;
      var rolePen = (left.m.r < 0 ? 120 : 0) + (right.m.r < 0 ? 90 : 0);

      var pScore =
        Math.min(leadMetric(left), 620) * 0.95 +
        (isOutlet ? right.m.os * 0.65 : right.m.ds * 0.65) +
        (sumSz * 42) +
        fullGradeBonus +
        coreBonus +
        contrastBonus +
        silhBonus +
        distinctBonus +
        crossColorPen -
        rolePen;

      return {
        color: left.m.c,
        group: left.m.g,
        p1: left,
        p2: right,
        pairScore: pScore
      };
    }

    var colorKeys = Object.keys(byColor);
    for (var cIdx = 0; cIdx < colorKeys.length; cIdx++) {
      var list = byColor[colorKeys[cIdx]].slice().sort(function (a, b) {
        return leadMetric(b) - leadMetric(a) || a.origIdx - b.origIdx;
      });

      var heroes = [];
      var discoveries = [];
      for (var k = 0; k < list.length; k++) {
        if (list[k].m.r === 1) heroes.push(list[k]);
        else discoveries.push(list[k]);
      }

      if ((heroes.length === 0 || discoveries.length === 0 || heroes.length > Math.ceil(list.length * 0.6)) && list.length >= 2) {
        heroes = list.slice(0, Math.ceil(list.length / 2));
        discoveries = list.slice(Math.ceil(list.length / 2));
      }

      discoveries.sort(function (a, b) {
        var sb = isOutlet ? b.m.os : b.m.ds;
        var sa = isOutlet ? a.m.os : a.m.ds;
        return sb - sa || a.origIdx - b.origIdx;
      });

      var used = {};
      for (var hIdx = 0; hIdx < heroes.length; hIdx++) {
        var h = heroes[hIdx];
        if (used[h.id]) continue;
        var bestJ = -1;
        var bestMatch = -1e9;
        for (var dIdx = 0; dIdx < discoveries.length; dIdx++) {
          var candD = discoveries[dIdx];
          if (used[candD.id]) continue;
          var dist = (h.m.bm && candD.m.bm && h.m.bm !== candD.m.bm) ? 120 : -80;
          var silh = silhouetteScore(h.m.g, candD.m.g) * 45;
          var grd = Math.min(h.m.sz, candD.m.sz) * 35 + candD.m.sz * 20;
          var baseD = isOutlet ? candD.m.os : candD.m.ds;
          var sc = baseD + dist + silh + grd;
          if (sc > bestMatch) {
            bestMatch = sc;
            bestJ = dIdx;
          }
        }
        if (bestJ !== -1) {
          var chosenD = discoveries[bestJ];
          used[h.id] = true;
          used[chosenD.id] = true;
          candidatePairs.push(buildPair(h, chosenD, true));
        }
      }

      var rem = [];
      for (var rIdx = 0; rIdx < list.length; rIdx++) {
        if (!used[list[rIdx].id]) rem.push(list[rIdx]);
      }
      while (rem.length >= 2) {
        var anchor = rem.shift();
        var pIdx = -1;
        for (var q = 0; q < rem.length; q++) {
          if (rem[q].m.bm !== anchor.m.bm && silhouetteScore(anchor.m.g, rem[q].m.g) >= 1.2) {
            pIdx = q;
            break;
          }
        }
        if (pIdx === -1) {
          for (var q2 = 0; q2 < rem.length; q2++) {
            if (rem[q2].m.bm !== anchor.m.bm) {
              pIdx = q2;
              break;
            }
          }
        }
        if (pIdx === -1) pIdx = rem.length - 1;
        var partner = rem.splice(pIdx, 1)[0];
        candidatePairs.push(buildPair(anchor, partner, false));
      }
      if (rem.length === 1) leftovers.push(rem[0]);
    }

    leftovers.sort(function (a, b) { return leadMetric(b) - leadMetric(a); });
    var usedLeft = {};
    for (var li = 0; li < leftovers.length; li++) {
      var la = leftovers[li];
      if (usedLeft[la.id]) continue;
      var anal = COLOR_ANALOGOUS[la.m.c] || [];
      var bestLj = -1;
      var bestLScore = -1e9;
      for (var lj = li + 1; lj < leftovers.length; lj++) {
        var lb = leftovers[lj];
        if (usedLeft[lb.id]) continue;
        var cMatch = la.m.c === lb.m.c ? 90 : (anal.indexOf(lb.m.c) !== -1 ? 55 : 0);
        var sMatch = silhouetteScore(la.m.g, lb.m.g) * 30;
        var dMatch = la.m.bm !== lb.m.bm ? 25 : -30;
        if (cMatch + sMatch + dMatch > bestLScore) {
          bestLScore = cMatch + sMatch + dMatch;
          bestLj = lj;
        }
      }
      if (bestLj !== -1) {
        var chosenLb = leftovers[bestLj];
        usedLeft[la.id] = true;
        usedLeft[chosenLb.id] = true;
        candidatePairs.push(buildPair(la, chosenLb, false));
      }
    }

    var orderedPairs = [];
    var usedPair = {};
    var colorCount = {};
    var groupCount = {};

    while (orderedPairs.length < candidatePairs.length) {
      var bestP = -1;
      var bestEff = -1e9;
      var prev = orderedPairs.length > 0 ? orderedPairs[orderedPairs.length - 1] : null;
      var prev2 = orderedPairs.length > 1 ? orderedPairs[orderedPairs.length - 2] : null;

      for (var pi = 0; pi < candidatePairs.length; pi++) {
        if (usedPair[pi]) continue;
        var cand = candidatePairs[pi];
        if (prev && cand.color === prev.color) continue;
        var cPen = (colorCount[cand.color] || 0) * 18 + (prev2 && cand.color === prev2.color ? 28 : 0);
        var gPen = (groupCount[cand.group] || 0) * 10 + (prev && cand.group === prev.group ? 20 : 0);
        var eff = cand.pairScore - cPen - gPen;
        if (eff > bestEff) {
          bestEff = eff;
          bestP = pi;
        }
      }
      if (bestP === -1) {
        for (var fb = 0; fb < candidatePairs.length; fb++) {
          if (!usedPair[fb]) { bestP = fb; break; }
        }
      }
      usedPair[bestP] = true;
      var sel = candidatePairs[bestP];
      orderedPairs.push(sel);
      colorCount[sel.color] = (colorCount[sel.color] || 0) + 1;
      groupCount[sel.group] = (groupCount[sel.group] || 0) + 1;
    }

    var flat = [];
    for (var oi = 0; oi < orderedPairs.length; oi++) {
      flat.push(orderedPairs[oi].p1, orderedPairs[oi].p2);
    }
    for (var sl = 0; sl < leftovers.length; sl++) {
      if (!usedLeft[leftovers[sl].id]) flat.push(leftovers[sl]);
    }
    return flat;
  }

  function orderAllFilteredEntries(entries, isOutlet) {
    var used = {};
    var finalOrder = [];

    function appendTier(tierList) {
      var pool = tierList.slice();
      if (finalOrder.length % 2 === 1 && pool.length > 0) {
        var oddPrev = finalOrder.pop();
        var mIdx = -1;
        for (var i = 0; i < pool.length; i++) {
          if (pool[i].m.c === oddPrev.m.c && pool[i].m.bm !== oddPrev.m.bm) { mIdx = i; break; }
        }
        if (mIdx === -1) {
          for (var j = 0; j < pool.length; j++) {
            if (pool[j].m.c === oddPrev.m.c) { mIdx = j; break; }
          }
        }
        if (mIdx === -1) mIdx = 0;
        var part = pool.splice(mIdx, 1)[0];
        used[part.id] = true;
        var oddLead = isOutlet ? oddPrev.m.os : oddPrev.m.hs;
        var partLead = isOutlet ? part.m.os : part.m.hs;
        if (oddLead >= partLead) finalOrder.push(oddPrev, part);
        else finalOrder.push(part, oddPrev);
      }
      var paired = pairAndInterleaveTier(pool, isOutlet);
      for (var k = 0; k < paired.length; k++) {
        used[paired[k].id] = true;
        finalOrder.push(paired[k]);
      }
    }

    // Camada 1: Elite (4-6 tamanhos ativos + miolo central íntegro — penalidades D-1/400 cliques atuam via score sem quebrar pares de cor)
    appendTier(entries.filter(function (e) {
      return !used[e.id] && e.m.sz >= 4 && e.m.ci === 1;
    }));

    // Camada 2: Demais saudáveis (4-6t sem miolo central, ou 3t com miolo central íntegro)
    appendTier(entries.filter(function (e) {
      return !used[e.id] && (e.m.sz >= 4 || (e.m.sz === 3 && e.m.ci === 1));
    }));

    // Camada 3: 3 tamanhos parciais
    appendTier(entries.filter(function (e) {
      return !used[e.id] && e.m.sz === 3;
    }));

    // Camada 4: Grades quebradas (1 a 2 tamanhos) e esgotados — final absoluto
    appendTier(entries.filter(function (e) {
      return !used[e.id] && e.m.sz === 2;
    }));
    appendTier(entries.filter(function (e) {
      return !used[e.id];
    }));

    return finalOrder;
  }

  function fetchMetaMap(metaUrl) {
    var cacheKey = 'tg_vf_meta_v1';
    try {
      var raw = w.sessionStorage && w.sessionStorage.getItem(cacheKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.u === metaUrl && parsed.d && parsed.d.items) {
          return Promise.resolve(parsed.d.items);
        }
      }
    } catch (_) {}

    var ctl = new AbortController();
    var tm = setTimeout(function () { ctl.abort(); }, 1450);
    return fetch(metaUrl, { credentials: 'omit', signal: ctl.signal })
      .then(function (r) {
        clearTimeout(tm);
        if (!r.ok) throw new Error('meta_http');
        return r.json();
      })
      .then(function (json) {
        if (!json || !json.items) throw new Error('meta_invalido');
        try {
          if (w.sessionStorage) {
            w.sessionStorage.setItem(cacheKey, JSON.stringify({ u: metaUrl, d: json }));
          }
        } catch (_) {}
        return json.items;
      });
  }

  function buildPageUrl(pageNum) {
    var u = new URL(w.location.href);
    u.searchParams.delete('ux_filtro');
    u.searchParams.set('results_only', 'true');
    u.searchParams.set('page', String(pageNum));
    return u.pathname + '?' + u.searchParams.toString();
  }

  function fetchExtraPageCards(pageNum) {
    var ctl = new AbortController();
    var tm = setTimeout(function () { ctl.abort(); }, 1450);
    return fetch(buildPageUrl(pageNum), {
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      signal: ctl.signal
    }).then(function (r) {
      clearTimeout(tm);
      if (!r.ok) throw new Error('page_http');
      return r.text();
    }).then(function (html) {
      var trimmed = String(html || '').trim();
      if (trimmed.charAt(0) === '{') {
        try {
          var parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed.html === 'string') html = parsed.html;
        } catch (_) {}
      }
      var doc = new DOMParser().parseFromString(html, 'text/html');
      return Array.prototype.slice.call(doc.querySelectorAll('.js-item-product[data-product-id]'));
    });
  }

  function hydrateCardsVisibilityAndImages(cards) {
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      card.classList.add('is-inViewport');
      // Nas primeiras 4 fileiras Mobile (8 cards), destravar srcset imediatamente para pintura instantânea
      if (i < 8) {
        var imgs = card.querySelectorAll('img[data-srcset]');
        for (var j = 0; j < imgs.length; j++) {
          var img = imgs[j];
          if (w.lazySizes && w.lazySizes.loader && typeof w.lazySizes.loader.unveil === 'function') {
            w.lazySizes.loader.unveil(img);
          } else if (!img.getAttribute('srcset')) {
            img.setAttribute('srcset', img.getAttribute('data-srcset'));
          }
        }
      }
    }
  }

  function installScrollPaginationSync(gridEl, seenIds, extraPagesLoaded, reachedEnd) {
    if (reachedEnd) {
      var lm = d.querySelectorAll('.js-load-more, #js-infinite-scroll-spinner');
      for (var i = 0; i < lm.length; i++) {
        lm[i].style.display = 'none';
      }
    } else if (extraPagesLoaded > 0 && w.XMLHttpRequest && !w.__TG_VF_XHR_PATCHED__) {
      w.__TG_VF_XHR_PATCHED__ = true;
      var origOpen = w.XMLHttpRequest.prototype.open;
      w.XMLHttpRequest.prototype.open = function (method, url) {
        try {
          if (typeof url === 'string' && url.indexOf('results_only=true') !== -1 && /[?&]page=(\d+)/.test(url)) {
            var full = new URL(url, w.location.origin);
            if (full.pathname === w.location.pathname) {
              var p = parseInt(full.searchParams.get('page'), 10);
              if (p >= 2) {
                full.searchParams.set('page', String(p + extraPagesLoaded));
                arguments[1] = full.pathname + full.search;
              }
            }
          }
        } catch (_) {}
        return origOpen.apply(this, arguments);
      };
    }

    if (w.MutationObserver) {
      var obs = new MutationObserver(function (mutations) {
        for (var m = 0; m < mutations.length; m++) {
          var added = mutations[m].addedNodes;
          for (var n = 0; n < added.length; n++) {
            var node = added[n];
            if (!node || node.nodeType !== 1) continue;
            if (node.matches && node.matches('.js-item-product[data-product-id]')) {
              var pid = String(node.getAttribute('data-product-id') || '');
              if (pid && seenIds[pid]) {
                if (node.parentNode) node.parentNode.removeChild(node);
              } else if (pid) {
                seenIds[pid] = true;
                node.classList.add('is-inViewport');
              }
            }
          }
        }
      });
      obs.observe(gridEl, { childList: true });
    }
  }

  try {
    var grid = d.querySelector('.js-product-table');
    if (!grid) {
      ctx.liberar();
      return;
    }

    var page1Nodes = Array.prototype.slice.call(grid.querySelectorAll('.js-item-product[data-product-id]'));
    if (page1Nodes.length <= 1) {
      ctx.liberar();
      return;
    }

    var hasLoadMore = !!d.querySelector('.js-load-more') && page1Nodes.length >= 12;
    var isRootProdutos = w.location.pathname.indexOf('/produtos') === 0;
    var maxTargetPage = hasLoadMore ? (isRootProdutos ? 5 : 4) : 1;

    var extraPromises = [];
    for (var p = 2; p <= maxTargetPage; p++) {
      extraPromises.push(fetchExtraPageCards(p));
    }

    Promise.all([
      fetchMetaMap(ctx.meta)['catch'](function () { return null; }),
      Promise.all(extraPromises.map(function (pr) {
        return pr.then(
          function (val) { return { ok: true, cards: val }; },
          function () { return { ok: false, cards: [] }; }
        );
      }))
    ]).then(function (res) {
      var metaItems = res[0] || {};
      var pageResults = res[1] || [];

      var allCards = page1Nodes.slice();
      var extraPagesLoaded = 0;
      var reachedEnd = !hasLoadMore;

      // Aceitar páginas contíguas a partir da página 2 para nunca saltar uma página na paginação infinita
      for (var i = 0; i < pageResults.length; i++) {
        if (!pageResults[i].ok) break;
        extraPagesLoaded++;
        var pCards = pageResults[i].cards;
        for (var c = 0; c < pCards.length; c++) {
          allCards.push(pCards[c]);
        }
        if (pCards.length < 12) {
          reachedEnd = true;
          break;
        }
      }

      var seenIds = {};
      var entries = [];
      for (var idx = 0; idx < allCards.length; idx++) {
        var el = allCards[idx];
        var pid = String(el.getAttribute('data-product-id') || '').trim();
        if (!pid || seenIds[pid]) continue;
        seenIds[pid] = true;
        var m = metaItems[pid] || fallbackMetaFromCard(el, idx);
        entries.push({
          id: pid,
          origIdx: idx,
          el: el,
          m: m
        });
      }

      if (entries.length <= 1) {
        ctx.liberar();
        return;
      }

      var ordered = orderAllFilteredEntries(entries, !!ctx.outlet);
      var orderedEls = [];
      var frag = d.createDocumentFragment();
      for (var o = 0; o < ordered.length; o++) {
        orderedEls.push(ordered[o].el);
        frag.appendChild(ordered[o].el);
      }

      // Remover apenas os cards antigos e inserir o fragmento ordenado preservando eventuais elementos auxiliares
      var currentCards = grid.querySelectorAll('.js-item-product');
      for (var r = 0; r < currentCards.length; r++) {
        if (currentCards[r].parentNode === grid) {
          grid.removeChild(currentCards[r]);
        }
      }
      grid.appendChild(frag);

      hydrateCardsVisibilityAndImages(orderedEls);
      installScrollPaginationSync(grid, seenIds, extraPagesLoaded, reachedEnd);
      ctx.liberar();

      try {
        var top12Healthy = 0;
        for (var t = 0; t < Math.min(12, ordered.length); t++) {
          if (ordered[t].m.sz >= 4) top12Healthy++;
        }
        var evData = {
          send_to: 'G-QK83GW3WCR',
          engine_mode: ctx.modo,
          outlet: !!ctx.outlet,
          cards_ordered: ordered.length,
          extra_pages: extraPagesLoaded,
          top12_4plus: top12Healthy,
          elapsed_ms: Date.now() - tStart
        };
        if (w.gtagTN) w.gtagTN('event', 'tg_vitrine_filtro_ok', evData);
        if (w.dataLayer) w.dataLayer.push({ event: 'tg_vitrine_filtro_ok', cards_ordered: ordered.length, top12_4plus: top12Healthy, elapsed_ms: evData.elapsed_ms });
      } catch (_) {}
    })['catch'](function () {
      off('exec_erro');
    });
  } catch (_) {
    off('init_erro');
  }
})();
