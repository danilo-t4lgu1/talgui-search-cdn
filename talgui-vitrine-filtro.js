/*!
 * Talgui Storefront Strategic Filter Vitrine Engine v2.1.0 (talgui-vitrine-filtro.js)
 * Contrato: window.TG_VF_CTX (tg-vitrine-filtro.js.tpl @ tema Morelia)
 *
 * Novidades V2.1:
 *   - Curadoria especializada para Filtros de Cor isolado (`6t -> 5t -> 4t -> 3t -> 2t -> 1t` + ritmo Mobile + fundo).
 *   - Curadoria editorial Mobile View para Filtros de Tamanho isolado (cor com cor + fundo com fundo + silhueta).
 *   - Curadoria especializada para Filtro conjunto Cor + Tamanho (fundo + silhueta + grade/comercial).
 *   - Mantém V2 completo para Preço (`Presenteie Até`), Outlet e `M Categoria`:
 *     1. Ordenação de 100% dos produtos da página filtrada (SSR <= 12 págs ou CDN > 12 págs).
 *     2. Curadoria Visual Real (Mobile 2 col & Desktop 4 col).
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
  var CDN_IMG_BASE = 'https://acdn-us.mitiendanube.com/stores/007/014/041/products/';

  var IGNORED_QUERY_RE = /^(utm_|ux|fbclid$|gclid$|gbraid$|wbraid$|msclkid$|ttclid$|srsltid$|mc_|_ga|_gl$|mpage$|page$|results_only$|nc$|preview$|menu$|live|busca_nativa$|tg_|sort_by$)/i;

  var PALETTE_BRIDGES = {
    'NEUTRO_ESCURO': { 'NEUTRO_CLARO': 115, 'TERROSO': 85, 'AZUL_PROFUNDO': 90, 'PASTEL_FRIO': 70, 'VINHO_INTENSO': 75 },
    'NEUTRO_CLARO': { 'NEUTRO_ESCURO': 115, 'TERROSO': 125, 'AZUL_PROFUNDO': 115, 'PASTEL_FRIO': 125, 'VERDE_BOTANICO': 105, 'SOLAR': 105, 'ROSA_QUENTE': 90, 'VINHO_INTENSO': 80 },
    'TERROSO': { 'NEUTRO_CLARO': 125, 'NEUTRO_ESCURO': 85, 'SOLAR': 95, 'VERDE_BOTANICO': 85, 'VINHO_INTENSO': 60 },
    'AZUL_PROFUNDO': { 'NEUTRO_CLARO': 115, 'PASTEL_FRIO': 105, 'NEUTRO_ESCURO': 90 },
    'PASTEL_FRIO': { 'NEUTRO_CLARO': 125, 'AZUL_PROFUNDO': 105, 'VERDE_BOTANICO': 80, 'SOLAR': 75 },
    'VERDE_BOTANICO': { 'NEUTRO_CLARO': 105, 'TERROSO': 85, 'PASTEL_FRIO': 80, 'SOLAR': 65 },
    'ROSA_QUENTE': { 'NEUTRO_CLARO': 90, 'VINHO_INTENSO': 85, 'PASTEL_FRIO': 65 },
    'VINHO_INTENSO': { 'NEUTRO_ESCURO': 75, 'NEUTRO_CLARO': 80, 'ROSA_QUENTE': 85, 'TERROSO': 60 },
    'SOLAR': { 'NEUTRO_CLARO': 105, 'TERROSO': 95, 'PASTEL_FRIO': 75, 'VERDE_BOTANICO': 65 },
    'ESTAMPADO': { 'NEUTRO_ESCURO': 70, 'NEUTRO_CLARO': 70, 'TERROSO': 70 }
  };

  function normToken(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function formatBRL(val) {
    var num = Math.round((Number(val) || 0) * 100) / 100;
    var parts = num.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return 'R$' + parts[0] + ',' + parts[1];
  }

  function isColorClash(m1, m2) {
    var c1 = m1.c, c2 = m2.c;
    if ((c1 === 'Verde' && (c2 === 'Vermelho/Vinho' || m2.sc === 'Pink' || c2 === 'Roxo/Lilás')) ||
      (c2 === 'Verde' && (c1 === 'Vermelho/Vinho' || m1.sc === 'Pink' || c1 === 'Roxo/Lilás'))) {
      return true;
    }
    if ((m1.sc === 'Pink' && (c2 === 'Amarelo' || c2 === 'Laranja' || m2.sc === 'Caramelo')) ||
      (m2.sc === 'Pink' && (c1 === 'Amarelo' || c1 === 'Laranja' || m1.sc === 'Caramelo'))) {
      return true;
    }
    if ((c1 === 'Roxo/Lilás' && (c2 === 'Amarelo' || c2 === 'Laranja' || c2 === 'Marrom')) ||
      (c2 === 'Roxo/Lilás' && (c1 === 'Amarelo' || c1 === 'Laranja' || c1 === 'Marrom'))) {
      return true;
    }
    return false;
  }

  function pairColorHarmony(m1, m2) {
    if (m1.pat !== m2.pat) return -520;
    if (m1.sc === m2.sc) return 340;
    if (isColorClash(m1, m2)) return -900;
    if (m1.c === m2.c && m1.c !== 'Outros') {
      return Math.abs((m1.gL || 1) - (m2.gL || 1)) <= 1 ? 185 : 70;
    }
    if (m1.cf && m1.cf === m2.cf) return 115;
    var bridge = (PALETTE_BRIDGES[m1.cf] && PALETTE_BRIDGES[m1.cf][m2.cf]) || 0;
    if (bridge >= 95) return 55;
    return -380;
  }

  function pairBgHarmony(m1, m2) {
    var bg1 = m1.bg !== undefined ? m1.bg : 0;
    var bg2 = m2.bg !== undefined ? m2.bg : 0;
    var t1 = m1.bgT !== undefined ? m1.bgT : 8;
    var t2 = m2.bgT !== undefined ? m2.bgT : 8;
    if (bg1 === bg2) {
      return 230 - Math.abs(t1 - t2) * 16;
    }
    // Choque direto entre estúdio branco frio (0) e editorial areia quente (1)
    if ((bg1 === 0 && bg2 === 1) || (bg1 === 1 && bg2 === 0)) return -310;
    return -190;
  }

  function pairFramingHarmony(m1, m2) {
    if (m1.g && m1.g === m2.g) return 250;
    if (m1.fr && m1.fr === m2.fr) return 145;
    // Silhuetas vizinhas só em último caso (vestido curto com midi, ou blusa estruturada com regata, ou calça com saia)
    if ((m1.fr === 'VC' && m2.fr === 'VL') || (m1.fr === 'VL' && m2.fr === 'VC')) return -220;
    if ((m1.fr === 'BA' && m2.fr === 'BL') || (m1.fr === 'BL' && m2.fr === 'BA')) return -240;
    if ((m1.fr === 'CL' && m2.fr === 'SC') || (m1.fr === 'SC' && m2.fr === 'CL')) return -260;
    // Veto absoluto a Top + Bottom ou Vestido + Saia/Short na mesma fileira
    return -1100;
  }

  function normalizeMeta(raw, cardEl, idx) {
    if (raw && raw.sc && raw.fr) return raw;
    if (raw) {
      return {
        c: raw.c || 'Outros',
        sc: raw.sc || raw.c || 'Outros',
        cf: raw.cf || 'NEUTRO_CLARO',
        pat: raw.pat || 0,
        bg: raw.bg !== undefined ? raw.bg : 0,
        bgT: raw.bgT !== undefined ? raw.bgT : 8,
        gL: raw.gL !== undefined ? raw.gL : 1,
        fr: raw.fr || 'BA',
        g: raw.g || 'Blusas',
        bm: raw.bm || '',
        sz: raw.sz !== undefined ? raw.sz : 3,
        ci: raw.ci !== undefined ? raw.ci : 1,
        r: raw.r !== undefined ? raw.r : 0,
        hs: raw.hs || 200,
        ds: raw.ds || 200,
        os: raw.os || 200
      };
    }

    var titleEl = cardEl ? cardEl.querySelector('.js-item-name, [aria-label], img[alt]') : null;
    var name = titleEl ? (titleEl.textContent || titleEl.getAttribute('aria-label') || titleEl.getAttribute('alt') || '') : '';
    var n = String(name).trim().toLowerCase();
    var fr = 'BA', g = 'Blusas';
    if (/macaquinho/.test(n)) { fr = 'VC'; g = 'Macaquinho'; }
    else if (/macac[aã]o/.test(n)) { fr = 'VL'; g = 'Macacão'; }
    else if (/vestido|chemise/.test(n)) {
      if (/longo|midi|m[ií]di/.test(n)) { fr = 'VL'; g = 'Vestido Midi'; }
      else { fr = 'VC'; g = 'Vestido Curto'; }
    } else if (/conjunto/.test(n)) { fr = 'CJ'; g = 'Conjuntos'; }
    else if (/cal[cç]a|pantalona|pantacourt/.test(n)) { fr = 'CL'; g = 'Calça Alfaiataria'; }
    else if (/saia/.test(n) && !/short/.test(n)) { fr = 'SC'; g = 'Saias'; }
    else if (/short|bermuda/.test(n)) { fr = 'SC'; g = 'Shorts'; }
    else if (/cropped|corset|regata|body|^top\b/.test(n)) { fr = 'BL'; g = 'Regatas'; }

    var c = 'Outros', sc = 'Off White', cf = 'NEUTRO_CLARO';
    if (/preta|preto/.test(n)) { c = 'Preto'; sc = 'Preto'; cf = 'NEUTRO_ESCURO'; }
    else if (/off[\s-]?white|branca|branco|cru/.test(n)) { c = 'Off White'; sc = 'Off White'; cf = 'NEUTRO_CLARO'; }
    else if (/marinho|petr[oó]leo/.test(n)) { c = 'Azul'; sc = 'Marinho'; cf = 'AZUL_PROFUNDO'; }
    else if (/azul\s*claro|celeste/.test(n)) { c = 'Azul'; sc = 'Azul Claro'; cf = 'PASTEL_FRIO'; }
    else if (/azul|jeans/.test(n)) { c = 'Azul'; sc = 'Azul Royal'; cf = 'AZUL_PROFUNDO'; }
    else if (/verde\s*claro|menta|pistache/.test(n)) { c = 'Verde'; sc = 'Verde Claro'; cf = 'PASTEL_FRIO'; }
    else if (/militar|oliva|verde/.test(n)) { c = 'Verde'; sc = 'Verde Oliva'; cf = 'VERDE_BOTANICO'; }
    else if (/marrom|chocolate|caf[eé]|caramelo/.test(n)) { c = 'Marrom'; sc = 'Marrom Escuro'; cf = 'TERROSO'; }
    else if (/bege|areia|nude|camel|caqui/.test(n)) { c = 'Bege'; sc = 'Bege Claro'; cf = 'NEUTRO_CLARO'; }
    else if (/pink|f[uú]csia/.test(n)) { c = 'Rosa'; sc = 'Pink'; cf = 'ROSA_QUENTE'; }
    else if (/rosa|ros[eê]/.test(n)) { c = 'Rosa'; sc = 'Rosa Claro'; cf = 'PASTEL_FRIO'; }
    else if (/vermelh|vinho|bord[oô]/.test(n)) { c = 'Vermelho/Vinho'; sc = 'Vinho'; cf = 'VINHO_INTENSO'; }
    else if (/amarel|manteiga|mostarda/.test(n)) { c = 'Amarelo'; sc = 'Amarelo Claro'; cf = 'SOLAR'; }

    var szCount = cardEl ? cardEl.querySelectorAll('.tg-sizes span, .item-sizes .size-block:not(.-no-stock)').length : 3;
    if (!szCount) szCount = 3;
    var scBase = szCount * 32 + 40;
    return {
      c: c, sc: sc, cf: cf, pat: /estampad|on[cç]a|po[aá]|listrad/.test(n) ? 1 : 0,
      bg: 0, bgT: 8, gL: 1, fr: fr, g: g,
      bm: n.split(/\s+/).slice(0, 2).join(' '),
      sz: szCount, ci: szCount >= 4 ? 1 : 0, r: idx < 12 ? 1 : 0,
      hs: scBase, ds: scBase, os: scBase
    };
  }

  function curateBandV2(bandEntries, isOutlet) {
    if (bandEntries.length <= 1) return bandEntries.slice();

    function leadMetric(e) {
      return isOutlet ? e.m.os : e.m.hs;
    }
    function rightMetric(e) {
      return isOutlet ? e.m.os : e.m.ds;
    }

    function makePairObj(a, b) {
      var oneLaunch = Boolean(a.m.wl) !== Boolean(b.m.wl);
      var aHero = a.m.r === 1, bHero = b.m.r === 1;
      var aFirst = oneLaunch
        ? !a.m.wl
        : ((aHero !== bHero)
          ? aHero
          : (leadMetric(a) !== leadMetric(b) ? leadMetric(a) > leadMetric(b) : a.origIdx <= b.origIdx));
      var left = aFirst ? a : b;
      var right = aFirst ? b : a;

      var minSz = Math.min(left.m.sz, right.m.sz);
      var sumSz = left.m.sz + right.m.sz;
      var colH = pairColorHarmony(left.m, right.m);
      var bgH = pairBgHarmony(left.m, right.m);
      var frH = pairFramingHarmony(left.m, right.m);
      var grdB = (minSz >= 6 ? 260 : (minSz === 5 ? 190 : (minSz === 4 ? 95 : 0))) + (sumSz * 28);
      var coreB = (left.m.ci && right.m.ci) ? 55 : 0;
      var contrastB = (left.m.r === 1 && right.m.r === 0) ? 95 : 0;
      var launchB = oneLaunch ? 165 : ((left.m.wl && right.m.wl) ? -210 : 0);
      var distB = (left.m.bm && right.m.bm && left.m.bm !== right.m.bm) ? 60 : -95;
      var penR = (left.m.r < 0 ? 110 : 0) + (right.m.r < 0 ? 75 : 0);

      var commScore = Math.min(leadMetric(left), 540) * 0.55 + Math.min(rightMetric(right), 460) * 0.35;
      var totalScore = commScore + colH + bgH + frH + grdB + coreB + contrastB + launchB + distB - penR;

      return {
        p1: left,
        p2: right,
        fr: left.m.fr,
        g: left.m.g,
        bg: left.m.bg,
        bgT: left.m.bgT,
        sc: left.m.sc,
        c: left.m.c,
        cf: left.m.cf,
        pat: left.m.pat,
        hasLaunch: Boolean(left.m.wl || right.m.wl),
        pure: left.m.sc === right.m.sc && left.m.bg === right.m.bg && left.m.fr === right.m.fr,
        pairScore: totalScore
      };
    }

    // 1. Agrupar por Família de Enquadramento Corporal (`fr`) para nunca misturar Top + Bottom ou Vestido + Saia
    var byFraming = {};
    for (var i = 0; i < bandEntries.length; i++) {
      var fKey = bandEntries[i].m.fr || 'BA';
      if (!byFraming[fKey]) byFraming[fKey] = [];
      byFraming[fKey].push(bandEntries[i]);
    }

    var allPairs = [];
    var crossFramingSingletons = [];

    var frKeys = Object.keys(byFraming);
    for (var fk = 0; fk < frKeys.length; fk++) {
      var fPool = byFraming[frKeys[fk]].slice().sort(function (a, b) {
        return leadMetric(b) - leadMetric(a) || a.origIdx - b.origIdx;
      });

      var usedInFr = {};

      // Passagem 1-Lançamento: Parear Lançamentos Semanais (`wl === 1`) com Veteranas (`!wl`) da mesma cor e silhueta!
      var frLaunches = [], frVets = [];
      for (var li = 0; li < fPool.length; li++) {
        if (fPool[li].m.wl) frLaunches.push(fPool[li]);
        else frVets.push(fPool[li]);
      }
      for (var lw = 0; lw < frLaunches.length; lw++) {
        var lIt = frLaunches[lw];
        if (usedInFr[lIt.id]) continue;
        var bestVi = -1, bestVSc = 100;
        for (var vi = 0; vi < frVets.length; vi++) {
          var vIt = frVets[vi];
          if (usedInFr[vIt.id] || vIt.m.c !== lIt.m.c || vIt.m.pat !== lIt.m.pat) continue;
          var vSc = (vIt.m.sc === lIt.m.sc ? 220 : 90) +
            (vIt.m.bg === lIt.m.bg ? 150 : -50) +
            (vIt.m.g === lIt.m.g ? 110 : 40) +
            (vIt.m.bm !== lIt.m.bm ? 60 : -100) +
            leadMetric(vIt) * 0.45;
          if (vSc > bestVSc) { bestVSc = vSc; bestVi = vi; }
        }
        if (bestVi !== -1) {
          var chosenVet = frVets[bestVi];
          usedInFr[chosenVet.id] = true;
          usedInFr[lIt.id] = true;
          allPairs.push(makePairObj(chosenVet, lIt));
        }
      }

      // Passagem 1A: Pares Puros (mesmo subtom `sc` + mesmo fundo `bg` + mesmo `pat`) com Hero + Carona
      var bucketMap = {};
      for (var bi = 0; bi < fPool.length; bi++) {
        var e = fPool[bi];
        if (usedInFr[e.id]) continue;
        var bKey = e.m.sc + '|' + e.m.bg + '|' + e.m.pat;
        if (!bucketMap[bKey]) bucketMap[bKey] = [];
        bucketMap[bKey].push(e);
      }

      var bKeys = Object.keys(bucketMap);
      for (var bk = 0; bk < bKeys.length; bk++) {
        var bList = bucketMap[bKeys[bk]];
        if (bList.length < 2) continue;

        var heroes = [], caronas = [];
        for (var x = 0; x < bList.length; x++) {
          if (bList[x].m.r === 1) heroes.push(bList[x]);
          else caronas.push(bList[x]);
        }
        if (heroes.length === 0 || caronas.length === 0 || heroes.length > Math.ceil(bList.length * 0.6)) {
          heroes = bList.slice(0, Math.ceil(bList.length / 2));
          caronas = bList.slice(Math.ceil(bList.length / 2));
        }
        caronas.sort(function (a, b) { return rightMetric(b) - rightMetric(a); });

        for (var hi = 0; hi < heroes.length; hi++) {
          var h = heroes[hi];
          if (usedInFr[h.id]) continue;
          var bestCi = -1, bestVal = -1e9;
          for (var ci = 0; ci < caronas.length; ci++) {
            var cd = caronas[ci];
            if (usedInFr[cd.id] || cd.id === h.id) continue;
            var subMatch = (h.m.g === cd.m.g ? 140 : 0) +
              (h.m.bm !== cd.m.bm ? 110 : -90) +
              Math.min(h.m.sz, cd.m.sz) * 30 -
              Math.abs((h.m.bgT || 8) - (cd.m.bgT || 8)) * 12 +
              rightMetric(cd) * 0.35;
            if (subMatch > bestVal) {
              bestVal = subMatch;
              bestCi = ci;
            }
          }
          if (bestCi !== -1) {
            var chosenC = caronas[bestCi];
            usedInFr[h.id] = true;
            usedInFr[chosenC.id] = true;
            allPairs.push(makePairObj(h, chosenC));
          }
        }

        // Parear pares restantes dentro do mesmo bucket puro
        var remPure = [];
        for (var rp = 0; rp < bList.length; rp++) {
          if (!usedInFr[bList[rp].id]) remPure.push(bList[rp]);
        }
        while (remPure.length >= 2) {
          var a1 = remPure.shift();
          var pick = 0;
          for (var rq = 0; rq < remPure.length; rq++) {
            if (remPure[rq].m.bm !== a1.m.bm && remPure[rq].m.g === a1.m.g) { pick = rq; break; }
          }
          var a2 = remPure.splice(pick, 1)[0];
          usedInFr[a1.id] = true;
          usedInFr[a2.id] = true;
          allPairs.push(makePairObj(a1, a2));
        }
      }

      // Passagem 1B: Sobras ímpares da mesma silhueta -> pareamento tonal harmônico + mesmo fundo de estúdio
      var remFr = [];
      for (var rf = 0; rf < fPool.length; rf++) {
        if (!usedInFr[fPool[rf].id]) remFr.push(fPool[rf]);
      }
      while (remFr.length >= 2) {
        var seed = remFr.shift();
        var bestIdx = 0;
        var bestCompat = -1e9;
        for (var rj = 0; rj < remFr.length; rj++) {
          var cand = remFr[rj];
          var compat =
            pairColorHarmony(seed.m, cand.m) * 1.25 +
            pairBgHarmony(seed.m, cand.m) * 1.15 +
            (seed.m.g === cand.m.g ? 120 : 0) +
            (seed.m.bm !== cand.m.bm ? 45 : -60) +
            Math.min(seed.m.sz, cand.m.sz) * 20;
          if (compat > bestCompat) {
            bestCompat = compat;
            bestIdx = rj;
          }
        }
        var partner = remFr.splice(bestIdx, 1)[0];
        allPairs.push(makePairObj(seed, partner));
      }
      if (remFr.length === 1) {
        crossFramingSingletons.push(remFr[0]);
      }
    }

    // Passagem 1C: Raríssimos singletons ímpares residuais entre silhuetas vizinhas (vão para o fim da banda)
    while (crossFramingSingletons.length >= 2) {
      var s1 = crossFramingSingletons.shift();
      var bIdx = 0, bSc = -1e9;
      for (var si = 0; si < crossFramingSingletons.length; si++) {
        var s2 = crossFramingSingletons[si];
        var sc = pairFramingHarmony(s1.m, s2.m) + pairColorHarmony(s1.m, s2.m) + pairBgHarmony(s1.m, s2.m);
        if (sc > bSc) { bSc = sc; bIdx = si; }
      }
      var sPartner = crossFramingSingletons.splice(bIdx, 1)[0];
      var crossPair = makePairObj(s1, sPartner);
      crossPair.pairScore -= 600; // Garantir que fique no final da respectiva camada de grade
      allPairs.push(crossPair);
    }

    // 2. Sequenciamento em Quartetos Harmônicos (Desktop 4 colunas = 2 pares da mesma silhueta e mesmo fundo!)
    var distinctFramings = frKeys.length;
    var orderedPairs = [];
    var usedPair = {};
    var subtoneCount = {};
    var framingRunCount = 0;

    while (orderedPairs.length < allPairs.length) {
      var bestPi = -1;
      var bestEff = -1e9;
      var prev = orderedPairs.length > 0 ? orderedPairs[orderedPairs.length - 1] : null;
      var prev2 = orderedPairs.length > 1 ? orderedPairs[orderedPairs.length - 2] : null;
      var isSecondHalfOfDesktopRow = (orderedPairs.length % 2 === 1);

      for (var pi = 0; pi < allPairs.length; pi++) {
        if (usedPair[pi]) continue;
        var cp = allPairs[pi];
        var eff = cp.pairScore;

        // Priorizar fortemente pares puros antes de pares tonais mistos
        if (cp.pure) eff += 190;

        if (prev) {
          // Evitar repetição consecutiva do exato mesmo subtom
          if (cp.sc === prev.sc) eff -= 520;
          else if (cp.c === prev.c && cp.c !== 'Outros') eff -= 140;

          // Evitar choque cromático direto entre fileiras / metade da linha Desktop
          if (isColorClash(cp.p1.m, prev.p2.m)) eff -= 480;
          // Intercalar pares com Lançamento Semanal para nunca monopolizar 100% das posições iniciais
          if (cp.hasLaunch && prev.hasLaunch) eff -= 195;

          var palBridge = (cp.cf === prev.cf)
            ? 95
            : ((PALETTE_BRIDGES[prev.cf] && PALETTE_BRIDGES[prev.cf][cp.cf]) || 0);
          eff += palBridge;

          if (isSecondHalfOfDesktopRow) {
            // Na mesma linha de 4 cards do Desktop (e bloco de 2 linhas Mobile):
            // Exigir MESMA silhueta (`fr`) e MESMO fundo fotográfico (`bg`)!
            if (cp.fr === prev.fr) eff += 340;
            else eff -= 380;

            if (cp.g === prev.g) eff += 95;

            if (cp.bg === prev.bg) eff += 240 - Math.abs((cp.bgT || 8) - (prev.bgT || 8)) * 12;
            else eff -= 290;
          } else {
            // Início de uma nova linha de 4 cards (novo Quarteto / Cápsula):
            // Em vitrines multimodelo (max_price=150, Outlet), alternar cápsulas de silhueta com ritmo editorial!
            if (distinctFramings >= 2) {
              if (cp.fr === prev.fr && framingRunCount >= 2) eff -= 165;
            }
            // Manter transição suave de fundo de estúdio para não piscar Branco/Areia a cada linha
            if (cp.bg === prev.bg) eff += 95;
          }
        }

        if (prev2 && cp.sc === prev2.sc) eff -= 85;
        eff -= (subtoneCount[cp.sc] || 0) * 16;

        if (eff > bestEff) {
          bestEff = eff;
          bestPi = pi;
        }
      }

      if (bestPi === -1) {
        for (var fb = 0; fb < allPairs.length; fb++) {
          if (!usedPair[fb]) { bestPi = fb; break; }
        }
      }

      usedPair[bestPi] = true;
      var chosen = allPairs[bestPi];
      if (prev && chosen.fr === prev.fr) framingRunCount++;
      else framingRunCount = 1;
      orderedPairs.push(chosen);
      subtoneCount[chosen.sc] = (subtoneCount[chosen.sc] || 0) + 1;
    }

    var flat = [];
    for (var oi = 0; oi < orderedPairs.length; oi++) {
      flat.push(orderedPairs[oi].p1, orderedPairs[oi].p2);
    }
    for (var cs = 0; cs < crossFramingSingletons.length; cs++) {
      flat.push(crossFramingSingletons[cs]);
    }
    return flat;
  }

  function curateMobileVisualBand(bandEntries, isOutlet, mode, prevTrailingHint) {
    if (bandEntries.length <= 1) return bandEntries.slice();

    function itemComm(e) {
      return isOutlet ? (e.m.os || 0) : (e.m.hs || 0);
    }
    function rightComm(e) {
      return isOutlet ? (e.m.os || 0) : (e.m.ds || 0);
    }

    function pairScoreForMode(a, b) {
      var bgH = pairBgHarmony(a.m, b.m);
      var frH = pairFramingHarmony(a.m, b.m);
      var colH = pairColorHarmony(a.m, b.m);
      var distB = (a.m.bm && b.m.bm && a.m.bm !== b.m.bm) ? 55 : -85;
      var comm = Math.min(itemComm(a), 540) * 0.42 + Math.min(rightComm(b), 460) * 0.28;
      var coreB = (a.m.ci && b.m.ci) ? 95 : ((a.m.ci || b.m.ci) ? 35 : 0);

      if (mode === 'color_only') {
        return bgH * 1.65 + frH * 1.25 + colH * 0.55 + coreB + distB + comm;
      }
      if (mode === 'size_only') {
        var exactSc = (a.m.pat === b.m.pat && a.m.sc === b.m.sc) ? 520 : 0;
        return exactSc + colH * 1.55 + bgH * 1.65 + frH * 1.15 + coreB * 0.6 + distB + comm * 0.75;
      }
      // color_and_size
      var minSz = Math.min(a.m.sz || 0, b.m.sz || 0);
      var szDepth = minSz * 45 + ((a.m.sz || 0) + (b.m.sz || 0)) * 20;
      return bgH * 1.6 + frH * 1.3 + colH * 0.6 + szDepth + coreB + distB + comm;
    }

    function buildPair(a, b) {
      var aScore = itemComm(a) + (a.m.ci ? 45 : 0) + (mode === 'color_and_size' ? (a.m.sz || 0) * 20 : 0);
      var bScore = itemComm(b) + (b.m.ci ? 45 : 0) + (mode === 'color_and_size' ? (b.m.sz || 0) * 20 : 0);
      var left = aScore >= bScore ? a : b;
      var right = aScore >= bScore ? b : a;
      return {
        p1: left,
        p2: right,
        bg: left.m.bg !== undefined ? left.m.bg : 0,
        bgT: left.m.bgT !== undefined ? left.m.bgT : 8,
        sc: left.m.sc || 'Outros',
        c: left.m.c || 'Outros',
        pat: left.m.pat || 0,
        fr: left.m.fr || 'BA',
        g: left.m.g || 'Blusas',
        sameBg: (left.m.bg === right.m.bg),
        sameSc: (left.m.sc === right.m.sc && left.m.pat === right.m.pat),
        score: pairScoreForMode(left, right),
        commPower: (itemComm(left) + itemComm(right)) / 2 + (left.m.ci && right.m.ci ? 60 : 0)
      };
    }

    var pool = bandEntries.slice().sort(function (a, b) {
      return (itemComm(b) + (b.m.ci ? 40 : 0)) - (itemComm(a) + (a.m.ci ? 40 : 0));
    });

    var trailingSingleton = null;
    if (pool.length % 2 === 1) {
      // Em banda ímpar, reservar o item menos forte comercialmente para o final da banda
      trailingSingleton = pool.pop();
    }

    var used = {};
    var pairs = [];

    function pairFromBucket(bucket) {
      var rem = [];
      var bUsed = {};
      for (var i = 0; i < bucket.length; i++) {
        var a = bucket[i];
        if (bUsed[a.id] || used[a.id]) continue;
        var bestJ = -1;
        var bestSc = -1e9;
        for (var j = i + 1; j < bucket.length; j++) {
          var b = bucket[j];
          if (bUsed[b.id] || used[b.id]) continue;
          var sc = pairScoreForMode(a, b);
          if (sc > bestSc) {
            bestSc = sc;
            bestJ = j;
          }
        }
        if (bestJ !== -1) {
          bUsed[a.id] = true;
          bUsed[bucket[bestJ].id] = true;
          used[a.id] = true;
          used[bucket[bestJ].id] = true;
          pairs.push(buildPair(a, bucket[bestJ]));
        } else {
          rem.push(a);
        }
      }
      return rem;
    }

    if (mode === 'size_only') {
      // 1A: Cor exata (subtom + liso/estampado) + Mesmo fundo (bg) + Mesma silhueta (fr)
      var bExact = {};
      for (var i1 = 0; i1 < pool.length; i1++) {
        var e1 = pool[i1];
        var k1 = e1.m.sc + '|' + e1.m.pat + '|' + e1.m.bg + '|' + e1.m.fr;
        if (!bExact[k1]) bExact[k1] = [];
        bExact[k1].push(e1);
      }
      Object.keys(bExact).forEach(function (k) { pairFromBucket(bExact[k]); });

      // 1B: Cor exata + Mesmo fundo (silhueta próxima)
      var bColorBg = {};
      for (var i2 = 0; i2 < pool.length; i2++) {
        if (used[pool[i2].id]) continue;
        var e2 = pool[i2];
        var k2 = e2.m.sc + '|' + e2.m.pat + '|' + e2.m.bg;
        if (!bColorBg[k2]) bColorBg[k2] = [];
        bColorBg[k2].push(e2);
      }
      Object.keys(bColorBg).forEach(function (k) { pairFromBucket(bColorBg[k]); });

      // 1C: Mesma família de cor + Mesmo fundo
      var bFamBg = {};
      for (var i3 = 0; i3 < pool.length; i3++) {
        if (used[pool[i3].id]) continue;
        var e3 = pool[i3];
        var k3 = e3.m.c + '|' + e3.m.pat + '|' + e3.m.bg;
        if (!bFamBg[k3]) bFamBg[k3] = [];
        bFamBg[k3].push(e3);
      }
      Object.keys(bFamBg).forEach(function (k) { pairFromBucket(bFamBg[k]); });
    } else {
      // color_only e color_and_size: priorizar Mesmo Fundo (bg) + Mesma Silhueta (fr)
      var bBgFr = {};
      for (var j1 = 0; j1 < pool.length; j1++) {
        var ej = pool[j1];
        var kj = ej.m.bg + '|' + ej.m.fr;
        if (!bBgFr[kj]) bBgFr[kj] = [];
        bBgFr[kj].push(ej);
      }
      Object.keys(bBgFr).forEach(function (k) { pairFromBucket(bBgFr[k]); });

      // Mesmo Fundo (bg)
      var bBgOnly = {};
      for (var j2 = 0; j2 < pool.length; j2++) {
        if (used[pool[j2].id]) continue;
        var ej2 = pool[j2];
        var kj2 = String(ej2.m.bg);
        if (!bBgOnly[kj2]) bBgOnly[kj2] = [];
        bBgOnly[kj2].push(ej2);
      }
      Object.keys(bBgOnly).forEach(function (k) { pairFromBucket(bBgOnly[k]); });
    }

    // Restante global dentro da banda
    var leftovers = [];
    for (var l = 0; l < pool.length; l++) {
      if (!used[pool[l].id]) leftovers.push(pool[l]);
    }
    pairFromBucket(leftovers);

    // Sequenciamento editorial das fileiras (Grid Mobile 2 colunas)
    var orderedPairs = [];
    var usedPair = {};

    if (mode === 'size_only') {
      // Agrupar blocos editoriais por Fundo (`bg`) e Cor (`sc`/`c`) para transição limpa no Mobile View
      var blockStats = {};
      for (var pIdx = 0; pIdx < pairs.length; pIdx++) {
        var pr = pairs[pIdx];
        var bk = pr.bg + '|' + pr.pat + '|' + pr.sc;
        if (!blockStats[bk]) {
          blockStats[bk] = { bg: pr.bg, pat: pr.pat, sc: pr.sc, bestComm: pr.commPower, pairs: [] };
        }
        if (pr.commPower > blockStats[bk].bestComm) blockStats[bk].bestComm = pr.commPower;
        blockStats[bk].pairs.push(pr);
      }
      var bgGroups = {};
      Object.keys(blockStats).forEach(function (bk) {
        var bObj = blockStats[bk];
        if (!bgGroups[bObj.bg]) bgGroups[bObj.bg] = { bg: bObj.bg, bestComm: 0, count: 0, blocks: [] };
        if (bObj.bestComm > bgGroups[bObj.bg].bestComm) bgGroups[bObj.bg].bestComm = bObj.bestComm;
        bgGroups[bObj.bg].count += bObj.pairs.length;
        bgGroups[bObj.bg].blocks.push(bObj);
      });
      var sortedBgKeys = Object.keys(bgGroups).sort(function (a, b) {
        return (bgGroups[b].bestComm + Math.min(bgGroups[b].count, 10) * 8) -
               (bgGroups[a].bestComm + Math.min(bgGroups[a].count, 10) * 8);
      });
      for (var bgK = 0; bgK < sortedBgKeys.length; bgK++) {
        var bgGrp = bgGroups[sortedBgKeys[bgK]];
        bgGrp.blocks.sort(function (a, b) {
          if (a.pat !== b.pat) return a.pat - b.pat;
          return (b.bestComm + Math.min(b.pairs.length, 6) * 15) - (a.bestComm + Math.min(a.pairs.length, 6) * 15);
        });
        for (var bl = 0; bl < bgGrp.blocks.length; bl++) {
          var blkPairs = bgGrp.blocks[bl].pairs.slice().sort(function (a, b) {
            if (a.sameSc !== b.sameSc) return a.sameSc ? -1 : 1;
            if (a.sameBg !== b.sameBg) return a.sameBg ? -1 : 1;
            return b.commPower - a.commPower;
          });
          for (var bp = 0; bp < blkPairs.length; bp++) {
            orderedPairs.push(blkPairs[bp]);
          }
        }
      }
    } else {
      // color_only & color_and_size: encadear fileiras mantendo continuidade de fundo (bg + bgT) e silhueta (fr)
      while (orderedPairs.length < pairs.length) {
        var prev = orderedPairs.length > 0 ? orderedPairs[orderedPairs.length - 1] : null;
        var bestIdx = -1;
        var bestEff = -1e9;
        for (var pi = 0; pi < pairs.length; pi++) {
          if (usedPair[pi]) continue;
          var cand = pairs[pi];
          var eff = cand.commPower + (cand.sameBg ? 240 : -180) + (cand.p1.m.fr === cand.p2.m.fr ? 140 : -90);
          if (!prev && prevTrailingHint) {
            if (cand.bg === prevTrailingHint.bg) eff += 220;
            if (cand.fr === prevTrailingHint.fr) eff += 120;
          }
          if (prev) {
            if (cand.bg === prev.bg) eff += 310 - Math.abs((cand.bgT || 8) - (prev.bgT || 8)) * 12;
            else eff -= 240;
            if (cand.fr === prev.fr) eff += 95;
            if (cand.g === prev.g) eff += 45;
          }
          if (eff > bestEff) {
            bestEff = eff;
            bestIdx = pi;
          }
        }
        if (bestIdx === -1) break;
        usedPair[bestIdx] = true;
        orderedPairs.push(pairs[bestIdx]);
      }
    }

    var flat = [];
    for (var fi = 0; fi < orderedPairs.length; fi++) {
      flat.push(orderedPairs[fi].p1, orderedPairs[fi].p2);
    }
    if (trailingSingleton) {
      flat.push(trailingSingleton);
    }
    return flat;
  }

  function orderAllFilteredEntriesV2(entries, isOutlet, isPriceShowcase, urlFilters) {
    var used = {};
    var finalOrder = [];
    var hasColorFilter = !!(urlFilters && urlFilters.cores && urlFilters.cores.length > 0);
    var hasSizeFilter = !!(urlFilters && urlFilters.tamanhos && urlFilters.tamanhos.length > 0);
    var filterVisualMode = (hasColorFilter && !hasSizeFilter)
      ? 'color_only'
      : ((!hasColorFilter && hasSizeFilter)
        ? 'size_only'
        : ((hasColorFilter && hasSizeFilter) ? 'color_and_size' : 'default'));

    function runBand(pred, allowOddBorrow) {
      var sub = [];
      for (var i = 0; i < entries.length; i++) {
        if (!used[entries[i].id] && pred(entries[i])) {
          sub.push(entries[i]);
        }
      }
      if (!sub.length) return;

      var prevTrailingHint = null;
      if (allowOddBorrow && finalOrder.length % 2 === 1) {
        // Se a banda anterior terminou ímpar, absorver o último item para fechar par harmônico
        var prevOdd = finalOrder.pop();
        sub.unshift(prevOdd);
      } else if (!allowOddBorrow && finalOrder.length % 2 === 1) {
        prevTrailingHint = finalOrder[finalOrder.length - 1].m;
      }

      var curated = filterVisualMode === 'default'
        ? curateBandV2(sub, isOutlet)
        : curateMobileVisualBand(sub, isOutlet, filterVisualMode, prevTrailingHint);
      for (var k = 0; k < curated.length; k++) {
        used[curated[k].id] = true;
        finalOrder.push(curated[k]);
      }
    }

    if (filterVisualMode === 'color_only') {
      // Filtro isolado de Cor: hierarquia estrita de grade decrescente 6t -> 5t -> 4t -> 3t -> 2t -> 1t -> 0t
      runBand(function (e) { return e.m.sz >= 6; }, false);
      runBand(function (e) { return e.m.sz === 5; }, false);
      runBand(function (e) { return e.m.sz === 4; }, false);
      runBand(function (e) { return e.m.sz === 3; }, false);
      runBand(function (e) { return e.m.sz === 2; }, false);
      runBand(function (e) { return e.m.sz === 1; }, false);
      runBand(function () { return true; }, false);
      return finalOrder;
    }

    if (filterVisualMode === 'size_only' || filterVisualMode === 'color_and_size') {
      // Filtro de Tamanho isolado ou Cor + Tamanho: curadoria editorial Mobile View em todos os itens com estoque
      runBand(function (e) { return e.m.sz > 0; }, false);
      runBand(function () { return true; }, false);
      return finalOrder;
    }

    if (isPriceShowcase) {
      // Presenteie Até (min_price= / max_price=): blindagem reforçada de grade cheia (5-6 tamanhos com miolo central íntegro) no topo!
      runBand(function (e) { return e.m.sz >= 5 && e.m.ci === 1; }, true);
      runBand(function (e) { return e.m.sz === 4 && e.m.ci === 1; }, true);
    } else {
      // Banda 1: Grade Completa Editorial (4 a 6 tamanhos com miolo central P/M ou 38/40 íntegro)
      runBand(function (e) { return e.m.sz >= 4 && e.m.ci === 1; }, true);
    }

    // Banda 2: Grade Saudável Complementar (4+ tamanhos sem miolo ou 3 tamanhos com miolo central íntegro)
    runBand(function (e) { return e.m.sz >= 4 || (e.m.sz === 3 && e.m.ci === 1); }, true);

    // Banda 3: 3 tamanhos parciais
    runBand(function (e) { return e.m.sz === 3; }, true);

    // Banda 4: Grades quebradas de 2 tamanhos (rodapé)
    runBand(function (e) { return e.m.sz === 2; }, true);

    // Banda 5: Última peça residual (1 tamanho / sem estoque) — final absoluto da página
    runBand(function () { return true; }, true);

    return finalOrder;
  }

  function inspectUrlFilters() {
    var u = new URL(w.location.href);
    var pathClean = u.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    var segs = pathClean ? pathClean.split('/') : [];
    var catHandle = segs.length > 0 ? segs[segs.length - 1] : '';
    var isAllProductsRoot = (catHandle === 'produtos' || catHandle === '');

    var catIdFromDom = null;
    var firstCatLink = d.querySelector('.js-product-table a[href*="entry_category_id="]');
    if (firstCatLink) {
      var cidMatch = String(firstCatLink.getAttribute('href') || '').match(/entry_category_id=(\d+)/);
      if (cidMatch) catIdFromDom = cidMatch[1];
    }

    var filters = {
      catToken: isAllProductsRoot ? null : (catIdFromDom || catHandle),
      catHandleFallback: isAllProductsRoot ? null : catHandle,
      mCategoria: null,
      maxPrice: null,
      minPrice: null,
      tamanhos: null,
      cores: null,
      hasUnknownFilter: false
    };

    u.searchParams.forEach(function (val, key) {
      if (!val || IGNORED_QUERY_RE.test(key)) return;
      var kLow = normToken(key);
      if (kLow === 'm_categoria') {
        filters.mCategoria = val.split('|').map(normToken).filter(Boolean);
      } else if (kLow === 'max_price' || kLow === 'price_max') {
        var mx = parseFloat(String(val).replace(',', '.'));
        if (!isNaN(mx) && mx > 0) filters.maxPrice = mx;
      } else if (kLow === 'min_price' || kLow === 'price_min') {
        var mn = parseFloat(String(val).replace(',', '.'));
        if (!isNaN(mn) && mn >= 0) filters.minPrice = mn;
      } else if (kLow === 'tamanho' || kLow === 'tamanhos' || kLow === 'size' || kLow === 'sizes') {
        filters.tamanhos = val.split('|').map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean);
      } else if (kLow === 'cor' || kLow === 'cores' || kLow === 'color' || kLow === 'colors') {
        filters.cores = val.split('|').map(function (s) { return normToken(s).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      } else {
        filters.hasUnknownFilter = true;
      }
    });

    return filters;
  }

  function matchCatalogFromCdn(metaItems, filters) {
    var matched = [];
    var ids = Object.keys(metaItems);
    for (var i = 0; i < ids.length; i++) {
      var pid = ids[i];
      var m = metaItems[pid];
      // Apenas itens com estoque e dados completos de card
      if (!m || !m.p || !m.s || !m.i1 || m.sz <= 0) continue;

      if (filters.catToken) {
        var ch = m.ch || [];
        if (ch.indexOf(filters.catToken) === -1 &&
          (!filters.catHandleFallback || ch.indexOf(filters.catHandleFallback) === -1)) {
          continue;
        }
      }

      if (filters.mCategoria && filters.mCategoria.length > 0) {
        var itemMc = normToken(m.mc || '');
        var okMc = false;
        for (var c = 0; c < filters.mCategoria.length; c++) {
          var targetMc = filters.mCategoria[c];
          if (itemMc === targetMc ||
            (targetMc === 'short' && itemMc === 'shorts') ||
            (targetMc === 'shorts' && itemMc === 'short') ||
            (targetMc === 'blusa' && itemMc === 'camisa')) {
            okMc = true;
            break;
          }
        }
        if (!okMc) continue;
      }

      if (filters.maxPrice !== null && m.p > filters.maxPrice + 0.01) continue;
      if (filters.minPrice !== null && m.p < filters.minPrice - 0.01) continue;

      if (filters.tamanhos && filters.tamanhos.length > 0) {
        var vsArr = String(m.vs || '').split(',');
        var okSz = false;
        for (var s = 0; s < filters.tamanhos.length; s++) {
          if (vsArr.indexOf(filters.tamanhos[s]) !== -1) { okSz = true; break; }
        }
        if (!okSz) continue;
      }

      if (filters.cores && filters.cores.length > 0) {
        var vcNorm = normToken((m.vc || '') + ' ' + (m.sc || '') + ' ' + (m.c || '')).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
        var okCor = false;
        for (var cl = 0; cl < filters.cores.length; cl++) {
          if (vcNorm.indexOf(filters.cores[cl]) !== -1) { okCor = true; break; }
        }
        if (!okCor) continue;
      }

      matched.push({ id: pid, m: m });
    }
    return matched;
  }

  function makeImageSrcset(imgSuffix) {
    var full = imgSuffix.indexOf('http') === 0 ? imgSuffix : (CDN_IMG_BASE + imgSuffix);
    var stem = full.replace(/-\d+-\d+\.(jpg|jpeg|png|webp)(\?.*)?$/i, '');
    if (stem === full) return full + ' 480w';
    return (
      stem + '-240-0.webp 240w, ' +
      stem + '-320-0.webp 320w, ' +
      stem + '-480-0.webp 480w, ' +
      stem + '-640-0.webp 640w, ' +
      stem + '-1024-1024.webp 1024w'
    );
  }

  function createInstallmentsEl(instCount, instValStr) {
    var wrap = d.createElement('div');
    wrap.className = 'js-max-installments-container js-max-installments item-installments mt-2';
    var inner = d.createElement('div');
    inner.className = 'js-max-installments product-installments installment-no-interest';

    var sAmt = d.createElement('span');
    sAmt.className = 'js-installment-amount product-installment-amount';
    sAmt.textContent = String(instCount);

    var sMid = d.createElement('span');
    var sSep = d.createElement('span');
    sSep.className = 'installment-short-separator';
    sSep.textContent = 'x ';
    sMid.appendChild(sSep);
    sMid.appendChild(d.createTextNode('de '));

    var sVal = d.createElement('span');
    sVal.className = 'js-installment-price product-installment-value';
    sVal.textContent = instValStr;

    var sEnd = d.createElement('span');
    sEnd.textContent = ' sem juros';

    inner.appendChild(sAmt);
    inner.appendChild(sMid);
    inner.appendChild(sVal);
    inner.appendChild(sEnd);
    wrap.appendChild(inner);
    return wrap;
  }

  function materializeCardFromTemplate(templateCard, pid, m) {
    var card = templateCard.cloneNode(true);
    card.setAttribute('data-product-id', pid);
    card.setAttribute('data-store', 'product-item-' + pid);
    card.setAttribute('data-component-value', pid);

    var qs = card.querySelector('.js-quickshop-container');
    if (qs) {
      qs.removeAttribute('data-variants');
      qs.setAttribute('data-quickshop-id', 'quick' + pid);
    }

    var ld = card.querySelector('script[type="application/ld+json"]');
    if (ld && ld.parentNode) ld.parentNode.removeChild(ld);

    var hiddenVariants = card.querySelector('.js-item-variants');
    if (hiddenVariants && hiddenVariants.parentNode) hiddenVariants.parentNode.removeChild(hiddenVariants);

    var prodUrl = '/produtos/' + m.s + '/';
    var links = card.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute('href', prodUrl);
      links[i].setAttribute('title', m.n);
      links[i].setAttribute('aria-label', m.n);
    }

    var pad = card.querySelector('.js-item-image-padding');
    if (pad) {
      pad.setAttribute('data-store', 'product-item-image-' + pid);
      // Preservar o padding-bottom uniforme do tema (settings.product_img_height / width) já presente no templateCard!
    }

    var imgWrap = card.querySelector('.item-image');
    var imgs = card.querySelectorAll('img.js-item-image');
    var imgPrimary = imgs[0] || card.querySelector('img');
    var imgSecondary = imgs.length > 1 ? imgs[1] : null;
    var placeholderSrc = imgPrimary ? (imgPrimary.getAttribute('src') || '') : '';

    if (imgPrimary) {
      var srcset1 = makeImageSrcset(m.i1);
      imgPrimary.setAttribute('alt', m.n);
      imgPrimary.setAttribute('data-srcset', srcset1);
      imgPrimary.removeAttribute('srcset');
      if (placeholderSrc && placeholderSrc.indexOf('empty-placeholder') !== -1) {
        imgPrimary.setAttribute('src', placeholderSrc);
      }
      imgPrimary.classList.remove('lazyloaded');
      imgPrimary.classList.add('lazyload');
    }

    if (m.i2) {
      if (imgWrap) imgWrap.classList.add('js-item-with-secondary-image');
      if (imgPrimary) imgPrimary.classList.add('item-image-primary');
      if (!imgSecondary && imgPrimary && imgPrimary.parentNode) {
        imgSecondary = imgPrimary.cloneNode(false);
        imgSecondary.className = 'js-item-image js-item-image-secondary lazyautosizes lazyload img-absolute img-absolute-centered fade-in item-image-secondary';
        imgSecondary.style.display = 'none';
        imgPrimary.parentNode.appendChild(imgSecondary);
      }
      if (imgSecondary) {
        imgSecondary.setAttribute('alt', m.n);
        imgSecondary.setAttribute('data-srcset', makeImageSrcset(m.i2));
        imgSecondary.removeAttribute('srcset');
      }
    } else {
      if (imgWrap) imgWrap.classList.remove('js-item-with-secondary-image');
      if (imgSecondary && imgSecondary.parentNode) imgSecondary.parentNode.removeChild(imgSecondary);
    }

    // Limpar flags específicas de outro produto
    var pFlags = card.querySelector('.product-flags');
    if (pFlags) pFlags.textContent = '';
    var tgSits = card.querySelectorAll('.tg-sit, .tg-pct');
    for (var ts = 0; ts < tgSits.length; ts++) {
      if (tgSits[ts].parentNode) tgSits[ts].parentNode.removeChild(tgSits[ts]);
    }

    var discPct = (m.cp && m.cp > m.p) ? Math.round(((m.cp - m.p) / m.cp) * 100) : 0;
    var labelsBox = card.querySelector('.labels');
    var offerLabel = card.querySelector('.js-offer-label');
    if (discPct > 0) {
      if (!offerLabel && labelsBox) {
        offerLabel = d.createElement('div');
        offerLabel.className = 'js-offer-label label label-accent mb-2';
        labelsBox.insertBefore(offerLabel, labelsBox.firstChild);
      }
      if (offerLabel) {
        offerLabel.classList.remove('tg-promo');
        offerLabel.style.display = '';
        offerLabel.textContent = '';
        var sMenos = d.createElement('span');
        sMenos.className = 'tg-menos';
        sMenos.textContent = '-';
        var sPct = d.createElement('span');
        sPct.className = 'js-offer-percentage';
        sPct.textContent = String(discPct);
        offerLabel.appendChild(sMenos);
        offerLabel.appendChild(sPct);
        offerLabel.appendChild(d.createTextNode('% OFF'));
      }
    } else if (offerLabel) {
      offerLabel.style.display = 'none';
    }

    // Grade de tamanhos no hover (.item-sizes) e inline (?ux=3 .tg-sizes)
    var allSz = m.as ? m.as.split(',').filter(Boolean) : [];
    var availSz = m.vs ? m.vs.split(',').filter(Boolean) : [];
    var availMap = {};
    for (var av = 0; av < availSz.length; av++) availMap[availSz[av]] = true;

    var itemSizes = card.querySelector('.item-sizes');
    if (itemSizes && allSz.length > 0) {
      itemSizes.textContent = '';
      var disp = allSz.slice(0, 7);
      for (var ds = 0; ds < disp.length; ds++) {
        var blk = d.createElement('div');
        if (ds === 6 && allSz.length > 7) {
          blk.className = 'size-block -last';
          blk.textContent = '+';
        } else {
          blk.className = 'size-block' + (availMap[disp[ds]] ? '' : ' -no-stock');
          blk.textContent = disp[ds];
        }
        itemSizes.appendChild(blk);
      }
    }

    var tgSizes = card.querySelector('.tg-sizes');
    if (tgSizes) {
      tgSizes.textContent = '';
      for (var uz = 0; uz < availSz.length; uz++) {
        var sp = d.createElement('span');
        sp.textContent = availSz[uz];
        tgSizes.appendChild(sp);
      }
    }

    var nameEl = card.querySelector('.js-item-name');
    if (nameEl) {
      nameEl.textContent = m.n;
      nameEl.setAttribute('data-store', 'product-item-name-' + pid);
    }

    var priceEl = card.querySelector('.js-price-display');
    if (priceEl) {
      priceEl.textContent = formatBRL(m.p);
      priceEl.setAttribute('data-product-price', String(Math.round(m.p * 100)));
      if (discPct > 0) priceEl.classList.add('item-price-sale');
      else priceEl.classList.remove('item-price-sale');
    }

    var cmpEl = card.querySelector('.js-compare-price-display');
    if (cmpEl) {
      if (discPct > 0) {
        cmpEl.textContent = formatBRL(m.cp);
        cmpEl.style.display = 'inline-block';
      } else {
        cmpEl.style.display = 'none';
      }
    }

    var pixEl = card.querySelector('.tg-pix');
    if (pixEl) {
      pixEl.textContent = formatBRL(Math.round(m.p * 95) / 100) + ' no Pix';
    }

    var instCount = Math.min(5, Math.floor(m.p / 70));
    var instWrap = card.querySelector('.js-max-installments-container');
    var priceContainer = card.querySelector('.item-price-container');
    if (instCount >= 2) {
      var instValStr = formatBRL(m.p / instCount);
      if (instWrap) {
        instWrap.style.display = '';
        var amtSpan = instWrap.querySelector('.js-installment-amount');
        var valSpan = instWrap.querySelector('.js-installment-price');
        if (amtSpan) amtSpan.textContent = String(instCount);
        if (valSpan) valSpan.textContent = instValStr;
      } else if (priceContainer) {
        priceContainer.appendChild(createInstallmentsEl(instCount, instValStr));
      }
    } else if (instWrap) {
      instWrap.style.display = 'none';
    }

    return card;
  }

  function hydrateCardsVisibilityAndImages(cards, forceUnveilCount) {
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      card.classList.add('is-inViewport');
      if (i < forceUnveilCount) {
        var imgs = card.querySelectorAll('img[data-srcset]');
        for (var j = 0; j < imgs.length; j++) {
          var img = imgs[j];
          if (img.classList.contains('js-item-image-secondary')) continue;
          if (w.lazySizes && w.lazySizes.loader && typeof w.lazySizes.loader.unveil === 'function') {
            w.lazySizes.loader.unveil(img);
          } else if (!img.getAttribute('srcset')) {
            img.setAttribute('srcset', img.getAttribute('data-srcset'));
          }
        }
      }
    }
  }

  function fetchMetaMap(metaUrl) {
    var cacheKey = 'tg_vf_meta_v2';
    try {
      var raw = w.sessionStorage && w.sessionStorage.getItem(cacheKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.u === metaUrl && parsed.d && parsed.d.items) {
          return Promise.resolve(parsed.d.items);
        }
      }
    } catch (_) { }

    var ctl = new AbortController();
    var tm = setTimeout(function () { ctl.abort(); }, 2200);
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
        } catch (_) { }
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

  function fetchExtraPageCards(pageNum, timeoutMs) {
    var ctl = new AbortController();
    var tm = setTimeout(function () { ctl.abort(); }, timeoutMs || 1800);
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
        } catch (_) { }
      }
      var doc = new DOMParser().parseFromString(html, 'text/html');
      return Array.prototype.slice.call(doc.querySelectorAll('.js-item-product[data-product-id]'));
    });
  }

  function readExpectedTotalItems(defaultCount) {
    var numEl = d.querySelector('.category-control-count-number');
    if (numEl) {
      var n = parseInt(String(numEl.textContent || '').replace(/\D+/g, ''), 10);
      if (!isNaN(n) && n > 0) return n;
    }
    var barEl = d.querySelector('.tg-bar-qtd');
    if (barEl) {
      var n2 = parseInt(String(barEl.textContent || '').replace(/\D+/g, ''), 10);
      if (!isNaN(n2) && n2 > 0) return n2;
    }
    return defaultCount;
  }

  function installVirtualCuratedPagination(gridEl, orderedList, initialBatchSize, templateCard, hasFullPageCoverage, seenIds, ssrPagesFetched) {
    var renderedCursor = 0;

    function renderNextChunk(chunkSize) {
      if (renderedCursor >= orderedList.length) return 0;
      var end = Math.min(orderedList.length, renderedCursor + chunkSize);
      var frag = d.createDocumentFragment();
      var newCards = [];

      for (var i = renderedCursor; i < end; i++) {
        var item = orderedList[i];
        var cardNode = item.el || materializeCardFromTemplate(templateCard, item.id, item.m);
        cardNode.__tgVfOwned = true;
        item.el = cardNode;
        newCards.push(cardNode);
        frag.appendChild(cardNode);
      }
      renderedCursor = end;
      gridEl.appendChild(frag);
      hydrateCardsVisibilityAndImages(newCards, chunkSize <= 36 ? 8 : 6);
      return newCards.length;
    }

    // Limpar cards atuais do grid e inserir o lote inicial curado (36 peças = 9 linhas Desktop / 18 linhas Mobile)
    var currentCards = gridEl.querySelectorAll('.js-item-product');
    for (var r = 0; r < currentCards.length; r++) {
      if (currentCards[r].parentNode === gridEl) {
        gridEl.removeChild(currentCards[r]);
      }
    }
    renderNextChunk(initialBatchSize);

    if (hasFullPageCoverage) {
      // Desativar completamente a paginação crua da NuvemShop (LS.hybridScroll via fetch/XHR + MutationObserver)
      var nativeControls = d.querySelectorAll('.js-load-more, #js-infinite-scroll-spinner');
      for (var nc = 0; nc < nativeControls.length; nc++) {
        if (nativeControls[nc].parentNode) nativeControls[nc].parentNode.removeChild(nativeControls[nc]);
      }

      if (w.fetch && !w.__TG_VF_BLOCK_NATIVE_FETCH__) {
        w.__TG_VF_BLOCK_NATIVE_FETCH__ = true;
        var origFetch = w.fetch;
        w.fetch = function (input) {
          try {
            var uStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
            if (uStr && uStr.indexOf('results_only=true') !== -1) {
              var fullF = new URL(uStr, w.location.origin);
              if (fullF.pathname === w.location.pathname) {
                return Promise.resolve(new Response('', { status: 200, headers: { 'Content-Type': 'text/html' } }));
              }
            }
          } catch (_) { }
          return origFetch.apply(this, arguments);
        };
      }

      if (w.XMLHttpRequest && !w.__TG_VF_BLOCK_NATIVE_SCROLL__) {
        w.__TG_VF_BLOCK_NATIVE_SCROLL__ = true;
        var origOpen = w.XMLHttpRequest.prototype.open;
        var origSend = w.XMLHttpRequest.prototype.send;
        w.XMLHttpRequest.prototype.open = function (method, url) {
          this.__tgBlockNative = false;
          if (typeof url === 'string' && url.indexOf('results_only=true') !== -1) {
            try {
              var full = new URL(url, w.location.origin);
              if (full.pathname === w.location.pathname) {
                this.__tgBlockNative = true;
              }
            } catch (_) { }
          }
          return origOpen.apply(this, arguments);
        };
        w.XMLHttpRequest.prototype.send = function () {
          if (this.__tgBlockNative) return;
          return origSend.apply(this, arguments);
        };
      }

      if (w.MutationObserver) {
        var guardObs = new MutationObserver(function (mutations) {
          for (var gm = 0; gm < mutations.length; gm++) {
            var gAdded = mutations[gm].addedNodes;
            for (var gn = 0; gn < gAdded.length; gn++) {
              var gNode = gAdded[gn];
              if (gNode && gNode.nodeType === 1 && gNode.matches && gNode.matches('.js-item-product') && !gNode.__tgVfOwned) {
                if (gNode.parentNode) gNode.parentNode.removeChild(gNode);
              }
            }
          }
        });
        guardObs.observe(gridEl, { childList: true });
      }

      // Sentinela de rolagem suave que materializa +24 cards já ordenados da memória em <2ms
      if (renderedCursor < orderedList.length) {
        var sentinel = d.createElement('div');
        sentinel.setAttribute('data-tg-vf-sentinel', '1');
        sentinel.style.cssText = 'width:100%;height:4px;clear:both;';
        if (gridEl.parentNode) {
          gridEl.parentNode.insertBefore(sentinel, gridEl.nextSibling);
        }

        if (w.IntersectionObserver) {
          var io = new IntersectionObserver(function (entriesIo) {
            for (var e = 0; e < entriesIo.length; e++) {
              if (entriesIo[e].isIntersecting) {
                renderNextChunk(24);
                if (renderedCursor >= orderedList.length) {
                  io.disconnect();
                  if (sentinel.parentNode) sentinel.parentNode.removeChild(sentinel);
                }
              }
            }
          }, { rootMargin: '950px 0px' });
          io.observe(sentinel);
        }

        // Fallback por evento scroll para navegadores ou testes automatizados
        var onScroll = function () {
          if (renderedCursor >= orderedList.length) {
            w.removeEventListener('scroll', onScroll);
            return;
          }
          var rect = gridEl.getBoundingClientRect();
          if (rect.bottom - w.innerHeight < 1100) {
            renderNextChunk(24);
          }
        };
        w.addEventListener('scroll', onScroll, { passive: true });
      }
    } else {
      // Fallback para URLs com filtros customizados desconhecidos >12 páginas
      if (ssrPagesFetched > 0 && w.XMLHttpRequest && !w.__TG_VF_XHR_OFFSET__) {
        w.__TG_VF_XHR_OFFSET__ = true;
        var origOpen2 = w.XMLHttpRequest.prototype.open;
        w.XMLHttpRequest.prototype.open = function (method, url) {
          try {
            if (typeof url === 'string' && url.indexOf('results_only=true') !== -1 && /[?&]page=(\d+)/.test(url)) {
              var full2 = new URL(url, w.location.origin);
              if (full2.pathname === w.location.pathname) {
                var p = parseInt(full2.searchParams.get('page'), 10);
                if (p >= 2) {
                  full2.searchParams.set('page', String(p + ssrPagesFetched));
                  arguments[1] = full2.pathname + full2.search;
                }
              }
            }
          } catch (_) { }
          return origOpen2.apply(this, arguments);
        };
      }
      if (w.MutationObserver) {
        var mo = new MutationObserver(function (mutations) {
          for (var m = 0; m < mutations.length; m++) {
            var added = mutations[m].addedNodes;
            for (var n = 0; n < added.length; n++) {
              var node = added[n];
              if (node && node.nodeType === 1 && node.matches && node.matches('.js-item-product[data-product-id]')) {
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
        mo.observe(gridEl, { childList: true });
      }
    }
  }

  if (w.__TG_VF_TEST_MODE__) {
    w.__TG_VF_EXPORTS__ = {
      orderAllFilteredEntriesV2: orderAllFilteredEntriesV2,
      curateMobileVisualBand: curateMobileVisualBand,
      inspectUrlFilters: inspectUrlFilters,
      matchCatalogFromCdn: matchCatalogFromCdn,
      normalizeMeta: normalizeMeta
    };
    ctx.liberar();
    return;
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

    var templateCard = page1Nodes[0].cloneNode(true);
    var hasLoadMore = !!d.querySelector('.js-load-more') && page1Nodes.length >= 12;
    var expectedTotal = readExpectedTotalItems(page1Nodes.length);
    var estPages = hasLoadMore ? Math.max(2, Math.ceil(expectedTotal / 12)) : 1;
    var urlFilters = inspectUrlFilters();

    // Estratégia Híbrida V2:
    // - Até 12 páginas (ex.: Novidades->Vestidos com 135 itens = 12 págs): busca 100% dos cards nativos via SSR paralelo!
    // - Mais de 12 páginas (ex.: max_price=150 com 474 itens = 40 págs, /sale/ amplo): usa 100% do catálogo CDN instantâneo (<15ms, 0 HTTP 429)!
    var useFullCdnCatalog = estPages > 12 && !urlFilters.hasUnknownFilter;
    var ssrTargetMaxPage = useFullCdnCatalog ? 1 : Math.min(estPages, 12);

    var extraPromises = [];
    for (var p = 2; p <= ssrTargetMaxPage; p++) {
      extraPromises.push(fetchExtraPageCards(p, 1950));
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
      var metaItems = res[0];
      var pageResults = res[1] || [];

      var page1ById = {};
      for (var p1 = 0; p1 < page1Nodes.length; p1++) {
        var pid1 = String(page1Nodes[p1].getAttribute('data-product-id') || '').trim();
        if (pid1) page1ById[pid1] = page1Nodes[p1];
      }

      var entries = [];
      var seenIds = {};
      var hasFullPageCoverage = false;
      var ssrPagesFetched = 0;
      var sourceMode = 'ssr_full';

      if (useFullCdnCatalog && metaItems) {
        var matched = matchCatalogFromCdn(metaItems, urlFilters);
        // Validar se o match do catálogo CDN cobriu a vitrine de forma consistente
        if (matched.length >= page1Nodes.length) {
          sourceMode = 'cdn_full';
          hasFullPageCoverage = true;
          // Incluir primeiro quaisquer nós da Página 1 e todos os itens em estoque do filtro
          for (var mi = 0; mi < matched.length; mi++) {
            var mId = matched[mi].id;
            if (seenIds[mId]) continue;
            seenIds[mId] = true;
            entries.push({
              id: mId,
              origIdx: mi,
              el: page1ById[mId] || null,
              m: normalizeMeta(matched[mi].m, page1ById[mId] || null, mi)
            });
          }
          // Garantir que nenhum item em estoque já presente na Página 1 fique de fora
          for (var pk = 0; pk < page1Nodes.length; pk++) {
            var pkId = String(page1Nodes[pk].getAttribute('data-product-id') || '').trim();
            if (pkId && !seenIds[pkId]) {
              var rawM = metaItems[pkId];
              if (!rawM || rawM.sz > 0) {
                seenIds[pkId] = true;
                entries.push({
                  id: pkId,
                  origIdx: entries.length,
                  el: page1Nodes[pk],
                  m: normalizeMeta(rawM, page1Nodes[pk], pk)
                });
              }
            }
          }
        }
      }

      // Caminho SSR Nativo (páginas <= 12 ou fallback caso CDN não tenha sido usado)
      if (entries.length === 0) {
        var allSsrCards = page1Nodes.slice();
        var reachedSsrEnd = !hasLoadMore;

        for (var i = 0; i < pageResults.length; i++) {
          if (!pageResults[i].ok) break;
          ssrPagesFetched++;
          var pCards = pageResults[i].cards;
          for (var c = 0; c < pCards.length; c++) {
            allSsrCards.push(pCards[c]);
          }
          if (pCards.length < 12) {
            reachedSsrEnd = true;
            break;
          }
        }
        if (1 + ssrPagesFetched >= estPages) reachedSsrEnd = true;
        hasFullPageCoverage = reachedSsrEnd;

        var mMap = metaItems || {};
        for (var idx = 0; idx < allSsrCards.length; idx++) {
          var el = allSsrCards[idx];
          var pid = String(el.getAttribute('data-product-id') || '').trim();
          if (!pid || seenIds[pid]) continue;
          seenIds[pid] = true;
          entries.push({
            id: pid,
            origIdx: idx,
            el: el,
            m: normalizeMeta(mMap[pid], el, idx)
          });
        }
      }

      if (entries.length <= 1) {
        ctx.liberar();
        return;
      }

      var isPriceShowcase = urlFilters.maxPrice !== null || urlFilters.minPrice !== null;
      var hasColorF = !!(urlFilters.cores && urlFilters.cores.length > 0);
      var hasSizeF = !!(urlFilters.tamanhos && urlFilters.tamanhos.length > 0);
      var filterVisualMode = (hasColorF && !hasSizeF) ? 'color_only' : ((!hasColorF && hasSizeF) ? 'size_only' : ((hasColorF && hasSizeF) ? 'color_and_size' : 'default'));
      var ordered = orderAllFilteredEntriesV2(entries, !!ctx.outlet, isPriceShowcase, urlFilters);
      var initialBatch = hasFullPageCoverage ? Math.min(36, ordered.length) : ordered.length;

      installVirtualCuratedPagination(
        grid,
        ordered,
        initialBatch,
        templateCard,
        hasFullPageCoverage,
        seenIds,
        ssrPagesFetched
      );

      ctx.liberar();

      try {
        var top12Healthy = 0;
        for (var t = 0; t < Math.min(12, ordered.length); t++) {
          if (ordered[t].m.sz >= 4) top12Healthy++;
        }
        var evData = {
          send_to: 'G-QK83GW3WCR',
          engine_mode: ctx.modo,
          engine_v: 2,
          filter_visual_mode: filterVisualMode,
          source_mode: sourceMode,
          full_coverage: hasFullPageCoverage,
          outlet: !!ctx.outlet,
          cards_ordered: ordered.length,
          top12_4plus: top12Healthy,
          elapsed_ms: Date.now() - tStart
        };
        if (w.gtagTN) w.gtagTN('event', 'tg_vitrine_filtro_ok', evData);
        if (w.dataLayer) {
          w.dataLayer.push({
            event: 'tg_vitrine_filtro_ok',
            engine_v: 2,
            filter_visual_mode: filterVisualMode,
            source_mode: sourceMode,
            full_coverage: hasFullPageCoverage,
            cards_ordered: ordered.length,
            top12_4plus: top12Healthy,
            elapsed_ms: evData.elapsed_ms
          });
        }
      } catch (_) { }
    })['catch'](function () {
      off('exec_erro');
    });
  } catch (_) {
    off('init_erro');
  }
})();
