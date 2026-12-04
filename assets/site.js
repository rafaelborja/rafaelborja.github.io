/* ============================================================
   site.js — shared behaviour for every page. No dependencies, no build.

   Every feature switches itself on from the markup it finds:

     <body data-depth data-tier="architect">   depth switch, chooser, debug view
     [data-for] / [data-not]                   audience tags (CSS does the hiding)
     [data-variant="simple|full"]              two drawings of one figure
     <ol id="in-short" hidden>                 the 30-second version
     .gloss / .caveat                          glossary terms, caveat chips
     figure .fig-body                          click to enlarge, INK sketch mode
     [data-meta]                               reading time and figure count
     .log .entry[data-tags][data-kind]         tag navigation on the home page
     .share [data-copy]                        share box: copy the entry's link
     GA_ID (in this file)                      analytics, only after the reader accepts
     <body data-register="family">             family register: white page, hand-drawn figures by default

   A page that uses none of these still works: nothing here is required.
   ============================================================ */
(function(){
  'use strict';
  var D = document, B = D.body;
  function $(s, r){ return (r || D).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function el(html){ var t = D.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function store(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
  function recall(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function words(node){ return (node.textContent.trim().match(/\S+/g) || []).length; }
  function showModal(d){ if (typeof d.showModal === 'function'){ if (!d.open) d.showModal(); } else d.setAttribute('open',''); }
  function closeModal(d){ if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open'); }
  function backdropCloses(d, fn){ d.addEventListener('click', function(e){ if (e.target === d) fn(); }); }

  var TIERS = ['business','architect','engineer'];
  // what the reader sees for each tier; 'business' stays the key in the markup and in analytics
  var LABEL = { business: 'Executive', architect: 'Architect', engineer: 'Engineer' };
  var LEVEL = {
    business:  'The argument, the risk and who answers for it. Terms are explained where they appear.',
    architect: 'Adds the standards by name, the design trade-offs and the full diagrams.',
    engineer:  'Adds clause-level detail, verbatim quotes and the sourcing notes.'
  };
  function tierOf(word){ return word === 'executive' ? 'business' : (TIERS.indexOf(word) > -1 ? word : null); }
  var NOTES = {
    business:  'Plain language. Terms are explained where they appear.',
    architect: 'Standards named, trade-offs argued. Dotted terms have definitions.',
    engineer:  'Everything: clause detail, verbatim quotes, sourcing notes.'
  };
  var hasDepth = B.hasAttribute('data-depth');
  var article = $('article');
  var debugOn = function(){ return B.classList.contains('debug'); };
  var tier = function(){ return B.getAttribute('data-tier') || ''; };

  /* One rule decides everything: does this audience see this element? */
  function seenBy(node, t){
    for (var n = node; n && n !== B; n = n.parentNode){
      if (!n.getAttribute) continue;
      var f = n.getAttribute('data-for'), x = n.getAttribute('data-not'), v = n.getAttribute('data-variant');
      if (f && f.trim().split(/\s+/).indexOf(t) === -1) return false;
      if (x && x.trim().split(/\s+/).indexOf(t) > -1) return false;
      if (v && ((v === 'simple') !== (t === 'business'))) return false;
    }
    return true;
  }

  /* Prose words this audience will actually read: no diagram labels, no hidden
     figure variants, no popover text, glossary definitions only when inline. */
  function proseWords(t){
    if (!article) return 0;
    var total = 0;
    $$('article > .wrap > *').forEach(function(block){
      if (!seenBy(block, t)) return;
      var c = block.cloneNode(true);
      $$('svg, .cav, .src, figcaption', c).forEach(function(x){ x.remove(); });
      $$('[data-for],[data-not],[data-variant]', c).forEach(function(x){
        var f = x.getAttribute('data-for'), n = x.getAttribute('data-not'), v = x.getAttribute('data-variant');
        if ((f && f.split(/\s+/).indexOf(t) === -1) || (n && n.split(/\s+/).indexOf(t) > -1) ||
            (v && ((v === 'simple') !== (t === 'business')))) x.remove();
      });
      $$(t !== 'business' ? '.gloss .d' : '.gloss.tip .d', c).forEach(function(x){ x.remove(); });
      total += words(c);
    });
    return total;
  }
  function figuresFor(t){
    return $$('article figure').filter(function(f){ return seenBy(f, t); }).length;
  }

  /* ============================================================
     Popovers: glossary terms and caveat chips
     ============================================================ */
  var glosses = $$('.gloss'), caveats = $$('.caveat');
  function closeAllPops(){
    glosses.concat(caveats).forEach(function(n){ n.classList.remove('open'); });
  }
  // keep a popover inside the viewport: measure, then nudge horizontally
  function clamp(panel){
    if (!panel) return;
    panel.style.marginLeft = '0px';
    var r = panel.getBoundingClientRect(), pad = 12, shift = 0;
    if (!r.width) return;
    if (r.left < pad) shift = pad - r.left;
    else if (r.right > window.innerWidth - pad) shift = (window.innerWidth - pad) - r.right;
    if (shift) panel.style.marginLeft = Math.round(shift) + 'px';
  }
  // a gloss is a popover for architects; for executives only when it is marked .tip (otherwise inline); never for engineers
  function glossIsPopover(g){ var t = tier(); return !debugOn() && t !== 'engineer' && (t !== 'business' || g.classList.contains('tip')); }
  function wirePopover(host, panelSel, enabled){
    var panel = $(panelSel, host);
    function toggle(e){
      if (!enabled()) return;
      if (panel && panel.contains(e.target)) return;      // clicks inside behave normally
      if (e.target.closest && e.target.closest('button')) return; // a button has its own job
      var was = host.classList.contains('open');
      closeAllPops();
      if (!was){ host.classList.add('open'); clamp(panel); }
      e.stopPropagation();
    }
    host.addEventListener('click', toggle);
    host.addEventListener('keydown', function(e){
      if (e.target !== host) return;
      if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); toggle(e); }
    });
    host.addEventListener('mouseenter', function(){ clamp(panel); });
    host.addEventListener('focusin', function(){ clamp(panel); });
  }
  glosses.forEach(function(g){ wirePopover(g, '.d', function(){ return glossIsPopover(g); }); });
  caveats.forEach(function(c){
    if (!$('button', c)) c.setAttribute('tabindex', '0');
    wirePopover(c, '.cav', function(){ return true; });
  });
  function refreshGlossFocus(){
    glosses.forEach(function(g){
      if (glossIsPopover(g)) g.setAttribute('tabindex','0'); else g.removeAttribute('tabindex');
    });
  }
  D.addEventListener('click', closeAllPops);
  D.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeAllPops(); });
  window.addEventListener('resize', closeAllPops);

  /* ============================================================
     Figures: caption chrome, zoom, motion, sketch
     ============================================================ */
  var ZOOM_ICON = '<span class="zoom" title="Click to enlarge" aria-hidden="true">' +
    '<svg viewBox="0 0 16 16" focusable="false"><path d="M9.4 2.6h4v4M13.4 2.6 8.9 7.1M6.6 13.4h-4v-4M2.6 13.4 7.1 8.9" ' +
    'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  var figures = $$('figure').filter(function(f){ return $('.fig-body', f); });

  figures.forEach(function(f){
    var cap = $('figcaption', f);
    if (cap){
      cap.appendChild(el(ZOOM_ICON));
      if ($('[data-variant]', f)) cap.appendChild(el('<span class="tag" data-variant-tag></span>'));
    }
    $$('.fig-body', f).forEach(function(fb){
      fb.setAttribute('role', 'button');
      fb.setAttribute('tabindex', '0');
      fb.setAttribute('aria-label', 'Enlarge this figure');
      fb.addEventListener('click', function(e){ e.stopPropagation(); openZoom(f); });
      fb.addEventListener('keydown', function(e){
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openZoom(f); }
      });
    });
  });

  var zoomDlg = null;
  function visibleMedia(f){
    var all = $$('.fig-body svg, .fig-body img, .fig-body video', f);
    for (var i = 0; i < all.length; i++) if (all[i].getBoundingClientRect().width > 0) return all[i];
    return all[0];
  }
  function openZoom(f){
    var media = visibleMedia(f);
    if (!media) return;
    if (!zoomDlg){
      zoomDlg = el('<dialog class="zoom-dlg" aria-label="Enlarged figure"><div class="hd"><span></span>' +
                   '<button type="button">close</button></div><div class="zoom-body"></div></dialog>');
      B.appendChild(zoomDlg);
      $('button', zoomDlg).addEventListener('click', closeZoom);
      backdropCloses(zoomDlg, closeZoom);
      zoomDlg.addEventListener('close', function(){ $('.zoom-body', zoomDlg).innerHTML = ''; });
    }
    var body = $('.zoom-body', zoomDlg), cap = $('figcaption', f), txt = '';
    body.innerHTML = '';
    body.appendChild(media.cloneNode(true));
    body.querySelectorAll('svg[data-tan]').forEach(tanSweep);
    clipPlay(body, true);
    // the caption also holds the icon and tag chips; take only its own text
    if (cap) for (var c = 0; c < cap.childNodes.length; c++){
      if (cap.childNodes[c].nodeType === 3) txt += cap.childNodes[c].textContent;
    }
    $('.hd span', zoomDlg).textContent = txt.replace(/\s+/g, ' ').trim() || 'Figure';
    showModal(zoomDlg);
  }
  function closeZoom(){ if (zoomDlg) closeModal(zoomDlg); }

  // figures animate only while they are actually on screen
  if ('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        en.target.classList.toggle('inview', en.isIntersecting);
        clipPlay(en.target, en.isIntersecting);
      });
    }, { rootMargin: '-8% 0px' });
    figures.forEach(function(f){ io.observe(f); });
  } else figures.forEach(function(f){ f.classList.add('inview'); });

  /* ---- looping clips:  <video controls muted loop playsinline preload="none">  in a figure ----
     Plays like a GIF, only while on screen. The markup keeps the controls, so the clip
     still works without script; under reduced motion it stays still until asked. */
  function clipPlay(root, on){
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    $$('video', root).forEach(function(v){
      if (still){ v.setAttribute('controls', ''); return; }
      v.removeAttribute('controls');
      v.muted = true;
      if (!on){ v.pause(); return; }
      var p = v.play();
      if (p && p.catch) p.catch(function(){ v.setAttribute('controls', ''); });
    });
  }

  /* ---- tangent sweep:  <svg data-tan="vertexX,vertexY,adjacentLength">  ----
     The markup is the 45-degree frame, so the figure is complete without script
     or with reduced motion. Parts are found by data-t on every frame, which also
     moves the pencil twins that INK adds later. */
  function tanSweep(svg){
    if (!window.requestAnimationFrame || !svg.closest) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var p = svg.getAttribute('data-tan').split(',').map(Number), vx = p[0], vy = p[1], A = p[2];
    var comma = /^(pt|fr)/.test(document.documentElement.lang || '');
    function num(v, d){
      if (Math.abs(v - Math.round(v)) < 0.005) return String(Math.round(v));
      var s = v.toFixed(d); return comma ? s.replace('.', ',') : s;
    }
    function all(k, fn){
      var n = svg.querySelectorAll('[data-t="' + k + '"]');
      for (var i = 0; i < n.length; i++) fn(n[i]);
    }
    // [milliseconds, from, to] in degrees; a segment that stays on 45 is the big stop
    var seg = [[2800,15,45],[3000,45,45],[2200,45,65],[500,65,65],[2200,65,45],[3000,45,45],[2800,45,15],[500,15,15]];
    var total = 0; seg.forEach(function(s){ total += s[0]; });
    function ease(u){ return u < .5 ? 2*u*u : 1 - 2*(1-u)*(1-u); }
    var clock = 0, last = null;
    function frame(now){
      if (!svg.isConnected) return;
      requestAnimationFrame(frame);
      var fig = svg.closest('figure');
      if (fig && !fig.classList.contains('inview')){ last = null; return; }
      if (last !== null) clock += Math.min(now - last, 100);
      last = now;
      var t = clock % total, i = 0;
      while (t >= seg[i][0]){ t -= seg[i][0]; i++; }
      var s = seg[i], u = t / s[0], stop = s[1] === 45 && s[2] === 45;
      var deg = stop ? 45 : s[1] + (s[2] - s[1]) * ease(u);
      var pop = stop ? ease(Math.min(1, t / 320, (s[0] - t) / 320)) : 0;
      var rad = deg * Math.PI / 180, tan = Math.tan(rad), y = vy - A * tan;
      all('hyp', function(e){ e.setAttribute('y2', y.toFixed(1)); });
      all('opp', function(e){ e.setAttribute('y2', y.toFixed(1)); });
      all('arc', function(e){
        e.setAttribute('d', 'M ' + (vx + 34) + ' ' + vy + ' A 34 34 0 0 0 ' +
          (vx + 34 * Math.cos(rad)).toFixed(1) + ' ' + (vy - 34 * Math.sin(rad)).toFixed(1));
      });
      all('opn', function(e){ e.setAttribute('y', ((vy + y) / 2 + 5).toFixed(1)); e.textContent = num(10 * tan, 1); });
      all('ang', function(e){ e.textContent = Math.round(deg) + '°'; e.setAttribute('font-size', (44 + 20 * pop).toFixed(1)); });
      all('div', function(e){ e.textContent = num(10 * tan, 1) + ' ÷ 10 ='; });
      all('val', function(e){ e.textContent = num(tan, 2); e.setAttribute('font-size', (30 + 24 * pop).toFixed(1)); });
      all('sun', function(e){ e.setAttribute('r', (38 * pop).toFixed(1)); });
      all('eq',  function(e){ e.setAttribute('opacity', pop.toFixed(2)); });
    }
    requestAnimationFrame(frame);
  }
  document.querySelectorAll('svg[data-tan]').forEach(tanSweep);

  /* ---- sketch mode (INK) ---- */
  var SKETCH_DEFS =
    '<svg class="defs" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">' +
    // userSpaceOnUse with an explicit region: a straight horizontal or vertical
    // line has a zero-area bounding box, and objectBoundingBox would paint nothing
    ['sketch|0.028|3|7|2.6|R|G', 'sketch2|0.045|2|23|1.6|R|G', 'sketch3|0.019|3|41|3.4|G|B'].map(function(s){
      var p = s.split('|');
      return '<filter id="' + p[0] + '" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" ' +
        'x="-40" y="-40" width="1000" height="700">' +
        '<feTurbulence type="fractalNoise" baseFrequency="' + p[1] + '" numOctaves="' + p[2] + '" seed="' + p[3] + '" result="n"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="n" scale="' + p[4] + '" xChannelSelector="' + p[5] + '" yChannelSelector="' + p[6] + '"/>' +
        '</filter>';
    }).join('') + '</svg>';
  var inkBtn = null, twinsBuilt = false;
  // Pencil is the second pass: clone every stroke once so each line is drawn
  // twice. Arrowheads are left alone — a filled polygon drawn twice is a blob.
  function buildTwins(){
    if (twinsBuilt) return;
    twinsBuilt = true;
    B.insertBefore(el(SKETCH_DEFS), B.firstChild);
    $$('.fig-body svg, .cav svg').forEach(function(svg){
      $$('rect,line,path,circle', svg).forEach(function(s){
        var twin = s.cloneNode(false);
        twin.removeAttribute('id');
        twin.setAttribute('class', ((s.getAttribute('class') || '') + ' ink-twin').trim());
        s.parentNode.insertBefore(twin, s.nextSibling);
      });
    });
  }
  function setInk(on, keep){
    if (on) buildTwins();
    B.classList.toggle('sketch', on);
    if (inkBtn) inkBtn.setAttribute('aria-pressed', String(on));
    if (keep !== false) store('ink', on ? '1' : '0');
  }
  var hasDrawings = !!$('.fig-body svg');

  /* ============================================================
     The 30-second version:  <ol id="in-short" hidden><li>…</li></ol>
     ============================================================ */
  var beats = $('#in-short'), shortDlg = null;
  var FT_OPEN = 'That is the argument. The rest of the article is why it is true.';
  var FT_DONE = "Time's up. You now know the argument. Everything else is evidence.";
  if (beats){
    var items = $$('li', beats);
    items.forEach(function(li, i){ li.style.setProperty('--i', i); });
    beats.style.setProperty('--slot', (30 / Math.max(items.length, 1)) + 's');
    beats.removeAttribute('hidden');
    beats.removeAttribute('id');
    shortDlg = el('<dialog class="short" id="in-short" aria-label="The article in thirty seconds">' +
      '<div class="hd"><span>The whole thing, in about 30 seconds</span><button type="button">close</button></div>' +
      '<div class="tick"><i></i></div><div class="bd"></div><div class="ft"></div></dialog>');
    B.appendChild(shortDlg);
    var bd = $('.bd', shortDlg), ft = $('.ft', shortDlg), bar = $('.tick i', shortDlg);
    bd.appendChild(beats);
    ft.textContent = FT_OPEN;
    var closeShort = function(){ beats.classList.remove('run'); closeModal(shortDlg); };
    $('.hd button', shortDlg).addEventListener('click', closeShort);
    backdropCloses(shortDlg, closeShort);
    // hovering the list pauses everything, including the bar, so the footer
    // can only change when the bar has genuinely finished
    bd.addEventListener('mouseenter', function(){ shortDlg.classList.add('paused'); });
    bd.addEventListener('mouseleave', function(){ shortDlg.classList.remove('paused'); });
    bar.addEventListener('animationend', function(){ ft.textContent = FT_DONE; });

    var openShort = function(){
      ft.textContent = FT_OPEN;
      shortDlg.classList.remove('paused');
      bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
      beats.classList.remove('run'); void beats.offsetWidth; beats.classList.add('run');
      showModal(shortDlg);
    };
    var standfirst = $('.standfirst');
    if (standfirst){
      var wrap = el('<span class="caveat"><button type="button" class="short-btn">' +
        '<svg class="clk" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
        '<path d="M8 4.3V8.1l2.7 1.7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        'IN SHORT</button><span class="cav narrow"><b>in short</b><span class="l">The whole argument in about thirty seconds. ' +
        'Read it first if you are deciding whether the rest earns your time, or last to check that it landed.</span></span></span>');
      standfirst.appendChild(D.createTextNode(' '));
      standfirst.appendChild(wrap);
      $('button', wrap).addEventListener('click', function(e){ e.stopPropagation(); closeAllPops(); openShort(); });
      wrap.addEventListener('mouseenter', function(){ clamp($('.cav', wrap)); });
    }
  }

  /* ============================================================
     Depth: bar, chooser, debug — only on pages with data-depth
     ============================================================ */
  var regNote = null, segBtns = {}, dbgPanel = null, dbgBtn = null, chooser = null, level = null;

  function applyTier(t, writeHash){
    if (TIERS.indexOf(t) === -1) t = 'business';
    B.setAttribute('data-tier', t);
    if (level){
      $$('[data-level]', level).forEach(function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === t)); });
      $('.ds', level).textContent = LEVEL[t];
      $('.hint', level).hidden = t !== 'business';
    }
    TIERS.forEach(function(k){ if (segBtns[k]) segBtns[k].setAttribute('aria-pressed', String(k === t)); });
    if (regNote) regNote.textContent = NOTES[t];
    renderMeta();
    $$('[data-variant-tag]').forEach(function(tag){
      tag.textContent = debugOn() ? 'both shown' : (t === 'business' ? 'simplified' : 'full');
    });
    closeAllPops();
    refreshGlossFocus();
    if (writeHash){
      try{ history.replaceState(null, '', '#' + (t === 'business' ? 'executive' : t) + (debugOn() ? '&debug' : '')); }catch(e){}
    }
  }
  function renderMeta(){
    var slot = $('[data-meta]');
    if (!slot || !article) return;
    var t = hasDepth ? tier() : 'architect';
    var mins = Math.max(1, Math.round(proseWords(t) / 230)), n = figuresFor(t);
    slot.textContent = mins + ' min read' + (n ? ' · ' + n + (n === 1 ? ' figure' : ' figures') : '');
  }

  // keep the reader's place: tiers differ in height, so anchor to the nearest
  // heading above the fold rather than to a pixel offset
  function anchorHeading(){
    var best = null;
    $$('article h2').forEach(function(h){
      if (h.offsetParent !== null && h.getBoundingClientRect().top <= 130) best = h;
    });
    return best;
  }
  function restore(h){
    if (!h || h.offsetParent === null) return;
    requestAnimationFrame(function(){
      window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 100);
    });
  }

  function buildDebugPanel(){
    var blocks = $$('article > .wrap > *').filter(function(b){ return b.tagName !== 'H2'; });
    var COL = { business:'#2B6CB0', architect:'#7C5CFF', engineer:'#2E9E5B' };
    var html = '<tr><td colspan="2" style="color:var(--muted)">WHAT EACH AUDIENCE READS</td></tr>';
    TIERS.forEach(function(t){
      var seen = blocks.filter(function(b){ return seenBy(b, t); });
      html += '<tr><td><span class="sw" style="background:' + COL[t] + '"></span>' + t +
              '</td><td class="n">' + seen.length + ' blk<br>' + proseWords(t) + ' w</td></tr>';
    });
    var combos = {};
    $$('article [data-for], article [data-not]').forEach(function(n){
      var key = n.hasAttribute('data-for') ? 'for ' + n.getAttribute('data-for') : 'not ' + n.getAttribute('data-not');
      combos[key] = (combos[key] || 0) + 1;
    });
    html += '<tr><td colspan="2" style="color:var(--muted);padding-top:.5rem">TAGS IN USE</td></tr>';
    Object.keys(combos).sort().forEach(function(k){
      html += '<tr><td>' + k + '</td><td class="n">' + combos[k] + '</td></tr>';
    });
    var spine = blocks.filter(function(b){ return !b.hasAttribute('data-for') && !b.hasAttribute('data-not'); }).length;
    html += '<tr><td>(untagged — everyone)</td><td class="n">' + spine + '</td></tr>';
    $('table', dbgPanel).innerHTML = html;
  }
  function setDebug(on){
    B.classList.add('debug-avail');
    B.classList.toggle('debug', on);
    if (dbgBtn) dbgBtn.setAttribute('aria-pressed', String(on));
    dbgPanel.hidden = !on;
    if (on) buildDebugPanel();
    applyTier(tier(), true);
  }

  function placeInk(parent, before){
    if (!hasDrawings) return;
    inkBtn = el('<button type="button" class="help ink-btn" aria-pressed="false" title="Draw the diagrams by hand, in pencil">INK</button>');
    parent.insertBefore(inkBtn, before || null);
    inkBtn.addEventListener('click', function(){ setInk(!B.classList.contains('sketch')); });
  }

  if (hasDepth){
    var reg = el('<div class="reg"><div class="wrap"><span class="reg-label">Reading level</span>' +
      '<span class="seg" role="group" aria-label="Reading level">' +
      TIERS.map(function(t){ return '<button type="button" data-tier-btn="' + t + '" aria-pressed="false">' + LABEL[t].toUpperCase() + '</button>'; }).join('') +
      '</span><span class="reg-note"></span>' +
      '<button type="button" class="help" data-help aria-label="Explain these options">?</button>' +
      '<button type="button" class="help dbg-btn" aria-pressed="false">DEBUG</button></div></div>');
    var mast = $('header.masthead');
    if (mast) mast.parentNode.insertBefore(reg, mast.nextSibling); else B.insertBefore(reg, article);
    regNote = $('.reg-note', reg);
    dbgBtn = $('.dbg-btn', reg);
    placeInk($('.wrap', reg), $('[data-help]', reg));
    $$('[data-tier-btn]', reg).forEach(function(b){
      var t = b.getAttribute('data-tier-btn');
      segBtns[t] = b;
      b.addEventListener('click', function(){
        var h = anchorHeading();
        applyTier(t, true); store('tier', t); restore(h);
      });
    });

    function minutes(t){ return Math.max(1, Math.round(proseWords(t) / 230)); }
    if (article){
      level = el('<div class="wrap"><aside class="box level" aria-label="Reading level">' +
        '<div class="hd"><span>Reading level</span><span class="for">change it any time</span></div>' +
        '<div class="bd"><div class="opts" role="group" aria-label="Reading level">' +
        TIERS.map(function(t){
          return '<button type="button" data-level="' + t + '" aria-pressed="false"><span class="nm">' + LABEL[t] +
                 '</span><span class="mn">' + minutes(t) + ' min</span></button>';
        }).join('') + '</div><p class="ds"></p>' +
        '<p class="hint">Technical reader? Architect and Engineer add the standards, the diagrams and the detail.</p>' +
        '</div></aside></div>');
      article.parentNode.insertBefore(level, article);
      $$('[data-level]', level).forEach(function(b){
        b.addEventListener('click', function(){
          var t = b.getAttribute('data-level');
          applyTier(t, true); store('tier', t);
        });
      });
    }

    chooser = el('<dialog class="chooser" aria-labelledby="chooser-h"><div class="hd">Reading levels</div>' +
      '<div class="bd"><h2 id="chooser-h">How do you want to read this?</h2>' +
      '<p class="sub">One article, three levels. Each one <em>adds</em> to the last; nothing is rewritten and nothing contradicts. ' +
      'You can change it at any point from the bar at the top.</p><div class="pick">' +
      '<button type="button" data-pick="business"><span class="nm">EXECUTIVE</span>The argument, the risk and who answers for it. No standards numbers, no token formats. Terms are explained where they appear.</button>' +
      '<button type="button" data-pick="architect"><span class="nm">ARCHITECT</span>Adds the standards by name, the design trade-offs and the full diagrams. Assumes you know the vocabulary.</button>' +
      '<button type="button" data-pick="engineer"><span class="nm">ENGINEER</span>Adds clause-level detail, verbatim quotes, and the places where vendor documentation contradicts vendor marketing.</button>' +
      '</div></div><div class="ft"><span>Your choice goes in the URL</span><button type="button" data-skip>close</button></div></dialog>');
    B.appendChild(chooser);
    var closeChooser = function(){ store('seen-chooser', '1'); closeModal(chooser); };
    $$('[data-pick]', chooser).forEach(function(p){
      p.addEventListener('click', function(){
        var t = p.getAttribute('data-pick');
        applyTier(t, true); store('tier', t); closeChooser();
      });
    });
    $('[data-skip]', chooser).addEventListener('click', closeChooser);
    chooser.addEventListener('close', function(){ store('seen-chooser', '1'); });
    backdropCloses(chooser, closeChooser);
    $('[data-help]', reg).addEventListener('click', function(){ showModal(chooser); });

    dbgPanel = el('<div class="dbg-panel" hidden><div class="t"><span>AUDIENCE MAP</span>' +
      '<button type="button" aria-label="Close">×</button></div><table></table>' +
      '<div class="note">Every audience shown at once. Debug colours are chrome, not the article palette.</div></div>');
    B.appendChild(dbgPanel);
    $('button', dbgPanel).addEventListener('click', function(){ setDebug(false); });
    dbgBtn.addEventListener('click', function(){ setDebug(!debugOn()); });
    D.addEventListener('keydown', function(e){
      // Shift+D anywhere reveals and toggles the authoring view
      if (e.shiftKey && (e.key === 'D' || e.key === 'd') && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)){
        setDebug(!debugOn());
      }
    });
    window.addEventListener('resize', function(){ if (!dbgPanel.hidden) buildDebugPanel(); });

    // initial state: URL hash, then remembered choice, then the executive version
    var hash = (location.hash || '').replace('#', ''), hashTier = null;
    hash.split('&').forEach(function(p){ if (tierOf(p)) hashTier = tierOf(p); });
    var wantDebug = /(^|&)debug/.test(hash) || /[?&]debug/.test(location.search);
    applyTier(hashTier || recall('tier') || 'business', false);
    if (wantDebug) setDebug(true);
    // a first visit opens in the executive version; the switch above the text offers the other two
    window.addEventListener('hashchange', function(){
      var t = null;
      (location.hash || '').replace('#', '').split('&').forEach(function(p){ if (tierOf(p)) t = tierOf(p); });
      if (t) applyTier(t, false);
    });
  } else {
    var barWrap = $('.bar .wrap');
    if (barWrap) placeInk(barWrap, null);
    renderMeta();
    refreshGlossFocus();
  }
  if (hasDrawings){
    // A reader's own choice wins. With none, family pages are drawn by hand and the rest are precise.
    var inkPref = recall('ink');
    setInk(inkPref === '1' || (inkPref !== '0' && B.getAttribute('data-register') === 'family'), false);
  }

  /* ============================================================
     Home: navigate the log by kind and by tag.   #tag=agentic-ai   #kind=essay
     ============================================================ */
  var log = $('.log'), filterBar = $('.filter .wrap');
  if (log && filterBar){
    var entries = $$('.entry', log), tagCount = {}, kindCount = {};
    entries.forEach(function(en){
      (en.getAttribute('data-tags') || '').split(/\s+/).filter(Boolean).forEach(function(t){ tagCount[t] = (tagCount[t] || 0) + 1; });
      var k = en.getAttribute('data-kind'); if (k) kindCount[k] = (kindCount[k] || 0) + 1;
    });
    var chip = function(filter, label, n){
      return '<button type="button" class="chipbtn" data-filter="' + filter + '" aria-pressed="false">' + label +
             (n ? '<span class="n">' + n + '</span>' : '') + '</button>';
    };
    var html = '<span class="lbl">Show</span>' + chip('all', 'everything', entries.length);
    Object.keys(kindCount).sort().forEach(function(k){ html += chip('kind:' + k, k + 's', kindCount[k]); });
    html += '<span class="sep" aria-hidden="true"></span>';
    Object.keys(tagCount).sort(function(a, b){ return tagCount[b] - tagCount[a] || a.localeCompare(b); })
      .forEach(function(t){ html += chip('tag:' + t, t, tagCount[t]); });
    filterBar.innerHTML = html;
    // a filter bar over one or two entries looks like an empty shop; it appears
    // by itself once there is something to filter
    if (entries.length < 3) filterBar.parentNode.hidden = true;
    var empty = el('<li class="empty" hidden>Nothing filed under that yet.</li>');
    log.appendChild(empty);

    var applyFilter = function(f, write){
      var parts = f.split(':'), shown = 0;
      entries.forEach(function(en){
        var ok = f === 'all' ||
          (parts[0] === 'kind' && en.getAttribute('data-kind') === parts[1]) ||
          (parts[0] === 'tag' && (' ' + (en.getAttribute('data-tags') || '') + ' ').indexOf(' ' + parts[1] + ' ') > -1);
        en.hidden = !ok; if (ok) shown++;
      });
      empty.hidden = shown > 0;
      $$('.chipbtn', filterBar).forEach(function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === f)); });
      if (write){ try{ history.replaceState(null, '', f === 'all' ? location.pathname : '#' + f.replace(':', '=')); }catch(e){} }
    };
    var fromHash = function(){
      var m = (location.hash || '').match(/^#(tag|kind)=([\w-]+)$/);
      applyFilter(m ? m[1] + ':' + m[2] : 'all', false);
    };
    filterBar.addEventListener('click', function(e){
      var b = e.target.closest('.chipbtn'); if (!b) return;
      var f = b.getAttribute('data-filter');
      applyFilter(b.getAttribute('aria-pressed') === 'true' ? 'all' : f, true);
    });
    // tag links inside entries filter in place rather than reloading
    log.addEventListener('click', function(e){
      var a = e.target.closest('.tags a'); if (!a) return;
      var m = (a.getAttribute('href') || '').match(/#tag=([\w-]+)$/);
      if (m){ e.preventDefault(); applyFilter('tag:' + m[1], true); window.scrollTo(0, filterBar.getBoundingClientRect().top + window.scrollY - 8); }
    });
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  // ---------- share box: copy the entry's link ----------
  document.addEventListener('click', function(e){
    var b = e.target.closest('[data-copy]'); if (!b) return;
    var url = b.getAttribute('data-copy') || location.href.split('#')[0];
    var done = function(){
      var was = b.textContent; b.textContent = 'Copied';
      setTimeout(function(){ b.textContent = was; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(url).then(done, function(){});
    } else {
      var t = document.createElement('textarea'); t.value = url;
      t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { if (document.execCommand('copy')) done(); } catch (err) {}
      document.body.removeChild(t);
    }
  });

  // ---------- analytics: Google Analytics 4, loaded only after the reader accepts ----------
  // Empty GA_ID = no analytics and no banner. Nothing is requested from Google before "Accept".
  var GA_ID = 'G-DWEP9S34PR';   // GA4 web stream for rafaelborja.github.io
  (function(){
    if (!GA_ID || location.protocol === 'file:') return;
    var KEY = 'analytics-consent', choice = null;
    try { choice = localStorage.getItem(KEY); } catch (e) {}
    function load(){
      window.dataLayer = window.dataLayer || [];
      window.gtag = function(){ window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', GA_ID);
      var s = document.createElement('script'); s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
      document.head.appendChild(s);
      trackReading();
    }
    // Which sections get read: one 'section_read' event per section the reader stayed in
    // for 5 seconds or more (section id, title, depth, seconds), and 'article_end' at the bottom.
    function trackReading(){
      var art = document.querySelector('article');
      if (!art || !('IntersectionObserver' in window)) return;
      var depth = function(){ return document.body.getAttribute('data-tier') || 'none'; };
      var marks = [].slice.call(art.querySelectorAll('h2[id]'));
      var end = document.querySelector('.share') || document.querySelector('.sources');
      if (end) marks.push(end);
      var cur = { id: 'intro', title: 'Introduction' }, t0 = Date.now(), sent = {}, ended = false;
      function close(){
        if (!cur) return;
        var secs = Math.min(Math.round((Date.now() - t0) / 1000), 900);
        if (secs >= 5 && !sent[cur.id]){
          sent[cur.id] = 1;
          window.gtag('event', 'section_read', { section: cur.id, section_title: cur.title, depth: depth(), seconds: secs });
        }
      }
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(e){
          if (!e.isIntersecting) return;
          var el = e.target;
          if (cur && cur.el === el) return;
          close();
          if (el.tagName === 'H2'){
            cur = { el: el, id: el.id, title: el.textContent.replace(/^\s*\d+\s*/, '').trim() }; t0 = Date.now();
          } else {
            cur = null;
            if (!ended){ ended = true; window.gtag('event', 'article_end', { depth: depth() }); }
          }
        });
      }, { rootMargin: '0px 0px -40% 0px' });
      marks.forEach(function(m){ io.observe(m); });
    }
    if (choice === 'yes') { load(); return; }
    if (choice === 'no' || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    var bar = document.createElement('div');
    bar.className = 'consent'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Visit counting');
    bar.innerHTML = '<div class="wrap"><p>May this site count your visit with Google Analytics? It sets cookies. Nothing loads unless you accept.</p>' +
      '<p class="acts"><button class="chipbtn" type="button" data-consent="yes">Accept</button>' +
      '<button class="chipbtn" type="button" data-consent="no">Decline</button></p></div>';
    bar.addEventListener('click', function(e){
      var b = e.target.closest('[data-consent]'); if (!b) return;
      var v = b.getAttribute('data-consent');
      try { localStorage.setItem(KEY, v); } catch (err) {}
      bar.parentNode.removeChild(bar);
      if (v === 'yes') load();
    });
    document.body.appendChild(bar);
  })();
})();
