/* 화공 계산기 — 계산 로직 & UI */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

  /* ───────── 숫자 처리 ───────── */
  function parseNum(v) {
    if (v === null || v === undefined) return NaN;
    const s = String(v).trim().replace(/[\s,]/g, '').replace(/×10\^?/g, 'e').replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => {
      const k = Object.keys(SUP).find((x) => SUP[x] === c);
      return k === undefined ? c : (k === '-' ? '-' : k);
    });
    if (s === '') return NaN;
    const n = Number(s);
    return isFinite(n) ? n : NaN;
  }
  function trimZeros(s) {
    if (s.indexOf('e') >= 0) return s;
    if (s.indexOf('.') < 0) return s;
    return s.replace(/0+$/, '').replace(/\.$/, '');
  }
  function fieldNum(v, sig) {
    sig = sig || 6;
    if (!isFinite(v)) return '';
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a >= 1e15 || a < 1e-6) return trimZeros(v.toExponential(Math.max(2, sig - 2)));
    return trimZeros(String(Number(v.toPrecision(sig))));
  }
  function sup(n) {
    return String(n).split('').map((c) => SUP[c] || c).join('');
  }
  function sci(v, sig) {
    sig = sig || 4;
    const s = v.toExponential(Math.max(1, sig - 2));
    const i = s.indexOf('e');
    return trimZeros(s.slice(0, i)) + '×10' + sup(parseInt(s.slice(i + 1), 10));
  }
  function grp(v, sig) {
    sig = sig || 4;
    if (!isFinite(v)) return '—';
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a >= 1e9 || a < 1e-4) return sci(v, sig);
    const s = trimZeros(String(Number(v.toPrecision(sig))));
    const neg = s.charAt(0) === '-';
    const body = neg ? s.slice(1) : s;
    const p = body.split('.');
    return (neg ? '-' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p[1] ? '.' + p[1] : '');
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ───────── 상태 ───────── */
  const state = { mode: 'liquid', preset: 'h2so4', gasStd: '25' };

  /* ═════════ ① 용액 제조 ═════════ */
  const el = {
    mw: $('#mw'), purity: $('#purity'), density: $('#density'), eqn: $('#eqn'),
    c2: $('#c2'), c2unit: $('#c2unit'), v2: $('#v2'), v2unit: $('#v2unit'), d2: $('#d2'),
    stockM: $('#stockM'), stockSub: $('#stockSub'), stockChips: $('#stockChips'),
    result: $('#prepResult'), chips: $('#presetChips'),
    solidHint: $('#solidHint'), pctHint: $('#pctHint'), d2Field: $('#d2Field')
  };

  function renderPresets() {
    const list = REAGENTS.filter((r) => (state.mode === 'liquid' ? !r.solid : r.solid));
    el.chips.innerHTML = list.map((r) => (
      `<button type="button" class="chip${r.id === state.preset ? ' on' : ''}" data-id="${r.id}">` +
      `<b>${esc(r.name)}</b><small>${esc(r.range)}</small></button>`
    )).join('');
  }

  function applyPreset(id) {
    const r = REAGENTS.find((x) => x.id === id);
    if (!r) return;
    state.preset = id;
    state.mode = r.solid ? 'solid' : 'liquid';
    setMode(state.mode, true);
    el.mw.value = String(r.mw);
    el.purity.value = String(r.purity);
    el.density.value = String(r.density);
    el.eqn.value = String(r.eq);
    renderPresets();
    updatePrep();
  }

  function setMode(mode, keepPreset) {
    state.mode = mode;
    $$('#modeSeg button').forEach((b) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.liquid-only').forEach((n) => { n.hidden = mode === 'solid'; });
    el.solidHint.hidden = mode !== 'solid';
    if (!keepPreset) {
      const list = REAGENTS.filter((r) => (mode === 'liquid' ? !r.solid : r.solid));
      if (list.length && !list.some((r) => r.id === state.preset)) {
        const r = list[0];
        state.preset = r.id;
        el.mw.value = String(r.mw);
        el.purity.value = String(r.purity);
        el.density.value = String(r.density);
        el.eqn.value = String(r.eq);
      }
    }
    renderPresets();
    updatePrep();
  }

  function stockInfo() {
    const mw = parseNum(el.mw.value);
    const purity = parseNum(el.purity.value);
    const density = parseNum(el.density.value);
    const eq = parseNum(el.eqn.value) || 1;
    const solid = state.mode === 'solid';
    const M = (!solid && mw > 0 && purity > 0 && density > 0) ? (10 * purity * density) / mw : NaN;
    const gL = isFinite(M) ? M * mw : NaN;
    return { mw, purity, density, eq, solid, M, N: isFinite(M) ? M * eq : NaN, gL };
  }

  function renderStock() {
    const s = stockInfo();
    const r = REAGENTS.find((x) => x.id === state.preset);
    if (s.solid) {
      el.stockM.textContent = s.mw > 0 ? grp(s.mw, 4) : '—';
      el.stockM.nextElementSibling.textContent = 'g/mol';
      const weighPerMol = (s.mw > 0 && s.purity > 0) ? s.mw / (s.purity / 100) : NaN;
      el.stockSub.textContent = r ? `${r.name} ${r.formula} · ${r.grade}` : '고체 시약';
      el.stockChips.innerHTML =
        `<span class="schip">순도 <b>${isFinite(s.purity) ? grp(s.purity, 3) : '—'}%</b></span>` +
        `<span class="schip">1 mol 칭량 <b>${isFinite(weighPerMol) ? grp(weighPerMol, 4) : '—'} g</b></span>` +
        `<span class="schip">가수 <b>${isFinite(s.eq) ? grp(s.eq, 3) : '—'}</b></span>`;
    } else {
      el.stockM.textContent = isFinite(s.M) ? grp(s.M, 4) : '—';
      el.stockM.nextElementSibling.textContent = 'M';
      el.stockSub.textContent = r
        ? `${r.name} ${r.formula} · ${r.range} · d ${r.density}`
        : '분자량·순도·비중으로 자동 계산';
      el.stockChips.innerHTML =
        `<span class="schip">노르말 <b>${isFinite(s.N) ? grp(s.N, 4) : '—'} N</b></span>` +
        `<span class="schip">질량농도 <b>${isFinite(s.gL) ? grp(s.gL, 4) : '—'} g/L</b></span>` +
        `<span class="schip">비중 <b>${isFinite(s.density) ? grp(s.density, 3) : '—'}</b></span>`;
    }
  }

  /* 목표 농도 → 몰수 / 순수 질량 */
  function targetAmount(c, unit, v2L, mw, eq, d2) {
    let mol = NaN, pureG = NaN;
    switch (unit) {
      case 'M': mol = c * v2L; break;
      case 'mM': mol = (c / 1000) * v2L; break;
      case 'N': mol = (c / (eq || 1)) * v2L; break;
      case 'pct': pureG = (c / 100) * (v2L * 1000 * d2); break;
      case 'ppm': pureG = (c * v2L) / 1000; break;
      case 'ppb': pureG = (c * v2L) / 1e6; break;
      case 'gL': pureG = c * v2L; break;
    }
    if (isFinite(mol) && mw > 0) pureG = mol * mw;
    if (!isFinite(mol) && isFinite(pureG) && mw > 0) mol = pureG / mw;
    return { mol, pureG };
  }

  const UNIT_LABEL = { M: 'M', mM: 'mM', N: 'N', pct: '%', ppm: 'ppm', ppb: 'ppb', gL: 'g/L' };

  function updatePrep() {
    renderStock();
    const d2Field = el.d2Field;
    d2Field.hidden = el.c2unit.value !== 'pct';
    el.pctHint.hidden = el.c2unit.value !== 'pct';

    const s = stockInfo();
    const c = parseNum(el.c2.value);
    const v2 = parseNum(el.v2.value);
    const v2L = el.v2unit.value === 'L' ? v2 : v2 / 1000;
    const d2 = parseNum(el.d2.value) || 1;
    const r = REAGENTS.find((x) => x.id === state.preset);
    const name = r ? r.name : '시약';
    const R = el.result;

    const bad = (msg) => {
      R.innerHTML = `<div class="res-empty"><span aria-hidden="true">⚗</span><p>${msg}</p></div>`;
    };

    if (!(s.mw > 0)) return bad('분자량(g/mol)을 입력하세요.');
    if (!(s.purity > 0 && s.purity <= 100)) return bad('순도는 0보다 크고 100 이하로 입력하세요.');
    if (!(v2 > 0)) return bad('목표 부피를 입력하세요.');
    if (!(c >= 0)) return bad('목표 농도를 입력하세요.');
    if (s.solid === false && !(s.density > 0)) return bad('액체 원액의 비중(g/mL)을 입력하세요.');

    const { mol, pureG } = targetAmount(c, el.c2unit.value, v2L, s.mw, s.eq, d2);
    if (!isFinite(pureG) || pureG < 0 || !isFinite(mol)) return bad('입력값을 확인하세요.');

    const v2mL = v2L * 1000;
    const targetDesc = `${grp(c, 4)} ${UNIT_LABEL[el.c2unit.value]} 용액 ${grp(v2, 6)} ${el.v2unit.value === 'L' ? 'L' : 'mL'}`;
    const purityF = s.purity / 100;

    let html = '';
    if (!s.solid) {
      const V1 = (mol / s.M) * 1000;                 // mL
      const massStock = V1 * s.density;              // g
      const solvent = v2mL - V1;
      const fold = V1 > 0 ? v2mL / V1 : NaN;
      if (!(V1 > 0)) return bad('원액 농도가 0입니다. 순도·비중을 확인하세요.');
      const over = solvent < 0;
      html =
        `<div class="res-top">
           <div class="res-kicker">필요한 ${grp(s.purity, 3)}% ${esc(name)}</div>
           <div class="res-value">${grp(V1, 4)}<span>mL</span></div>
           <div class="res-sub">${esc(name)} ${esc(r ? r.formula : '')} · ${targetDesc}</div>
         </div>
         <p class="res-sentence">${esc(name)} <b>${grp(V1, 3)} mL</b>를 취해 <b>증류수(용매)로 ${grp(v2, 6)} ${el.v2unit.value === 'L' ? 'L' : 'mL'}까지 정용</b>하세요.</p>
         <div class="res-grid">
           <div><span>원액 농도</span><b>${grp(s.M, 4)} M</b><em>${grp(s.N, 4)} N</em></div>
           <div><span>필요한 순수 ${esc(name)}</span><b>${grp(pureG, 4)} g</b><em>원액 ${grp(massStock, 4)} g</em></div>
           <div><span>몰수</span><b>${grp(mol, 4)} mol</b><em>${grp(mol * 1000, 4)} mmol</em></div>
           <div><span>가할 용매</span><b>${over ? '부피 초과' : '약 ' + grp(solvent, 4) + ' mL'}</b><em>${over ? '원액만으로 목표 부피를 넘습니다' : '정용 전 가수량 근사'}</em></div>
           <div><span>희석 배수</span><b>${grp(fold, 4)}배</b><em>원액 1 : 용매 ${grp(fold - 1, 3)}</em></div>
           <div><span>질량농도</span><b>${grp((pureG / v2L), 4)} g/L</b><em>${grp((pureG / v2L) * 1000, 4)} ppm</em></div>
         </div>
         <button type="button" class="copy-btn" data-copy="1">결과 복사</button>`;
      R.dataset.text =
        `${name} ${grp(s.purity, 3)}% (${grp(s.M, 4)} M, ${grp(s.N, 4)} N) — ${targetDesc}\n` +
        `→ ${name} ${grp(V1, 4)} mL를 취해 증류수로 ${grp(v2, 6)} ${el.v2unit.value === 'L' ? 'L' : 'mL'}까지 정용 (희석 ${grp(fold, 3)}배)\n` +
        `· 필요한 순수 ${name}: ${grp(pureG, 5)} g (원액 ${grp(massStock, 5)} g)\n` +
        `· 몰수: ${grp(mol, 5)} mol / 가할 용매 약 ${grp(solvent, 5)} mL`;
    } else {
      const weigh = pureG / purityF;                 // g
      const inMg = weigh < 1;
      const bigVal = inMg ? grp(weigh * 1000, 4) : grp(weigh, 4);
      const bigUnit = inMg ? 'mg' : 'g';
      html =
        `<div class="res-top">
           <div class="res-kicker">칭량할 ${grp(s.purity, 3)}% ${esc(name)}</div>
           <div class="res-value">${bigVal}<span>${bigUnit}</span></div>
           <div class="res-sub">${esc(name)} ${esc(r ? r.formula : '')} · ${targetDesc}</div>
         </div>
         <p class="res-sentence">${esc(name)} <b>${bigVal} ${bigUnit}</b>을 비커에 넣고 증류수에 녹인 뒤 <b>${grp(v2, 6)} ${el.v2unit.value === 'L' ? 'L' : 'mL'}까지 정용</b>하세요.</p>
         <div class="res-grid">
           <div><span>분자량</span><b>${grp(s.mw, 5)} g/mol</b><em>가수 ${grp(s.eq, 3)}</em></div>
           <div><span>필요한 순수 ${esc(name)}</span><b>${grp(pureG, 4)} g</b><em>${grp(pureG * 1000, 4)} mg</em></div>
           <div><span>몰수</span><b>${grp(mol, 4)} mol</b><em>${grp(mol * 1000, 4)} mmol</em></div>
           <div><span>순도 보정</span><b>÷ ${grp(purityF, 4)}</b><em>순도 ${grp(s.purity, 3)}%</em></div>
           <div><span>질량농도</span><b>${grp(pureG / v2L, 4)} g/L</b><em>${grp((pureG / v2L) * 1000, 4)} ppm</em></div>
           <div><span>노르말 환산</span><b>${grp((mol / v2L) * s.eq, 4)} N</b><em>${grp(mol / v2L, 4)} M</em></div>
         </div>
         <button type="button" class="copy-btn" data-copy="1">결과 복사</button>`;
      R.dataset.text =
        `${name} ${grp(s.purity, 3)}% — ${targetDesc}\n` +
        `→ ${name} ${bigVal} ${bigUnit}을 달아 증류수에 녹인 뒤 ${grp(v2, 6)} ${el.v2unit.value === 'L' ? 'L' : 'mL'}까지 정용\n` +
        `· 필요한 순수 ${name}: ${grp(pureG, 5)} g / 몰수 ${grp(mol, 5)} mol`;
    }
    R.innerHTML = html;
  }

  /* 이벤트 연결 */
  [el.mw, el.purity, el.density, el.eqn, el.c2, el.v2, el.d2].forEach((n) => {
    n.addEventListener('input', updatePrep);
  });
  el.c2unit.addEventListener('change', updatePrep);
  el.v2unit.addEventListener('change', updatePrep);
  el.chips.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (b) applyPreset(b.dataset.id);
  });
  $('#modeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (b) setMode(b.dataset.mode, false);
  });
  $('#prepResult').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const txt = el.result.dataset.text || '';
    try {
      await navigator.clipboard.writeText(txt);
      b.textContent = '복사됨 ✓';
    } catch (err) {
      const ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); b.textContent = '복사됨 ✓'; } catch (e2) { b.textContent = '복사 실패'; }
      document.body.removeChild(ta);
    }
    setTimeout(() => { b.textContent = '결과 복사'; }, 1600);
  });

  /* 히어로 칩 */
  const heroChips = $('#heroChips');
  heroChips.insertAdjacentHTML('beforeend', ['h2so4', 'hcl', 'hno3', 'h3po4', 'naoh']
    .map((id) => { const r = REAGENTS.find((x) => x.id === id); return `<button type="button" data-hero="${id}">${esc(r.name)} ${esc(r.range)}</button>`; })
    .join(''));
  heroChips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hero]');
    if (!b) return;
    applyPreset(b.dataset.hero);
    $('#prepCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ═════════ ② 단순 희석 ═════════ */
  const dEl = {
    c1: $('#c1'), c1u: $('#c1unit'), c2: $('#c2d'), c2u: $('#c2dunit'),
    v2: $('#vd2'), v2u: $('#vd2unit'), mw: $('#mwDil'), eq: $('#eqDil'), out: $('#dilResult')
  };

  function toMgL(v, unit, mw, eq) {
    switch (unit) {
      case 'M': return v * mw * 1000;
      case 'mM': return v * mw;
      case 'N': return (v / (eq || 1)) * mw * 1000;
      case 'pct': return v * 10000;
      case 'ppm': return v;
      case 'ppb': return v / 1000;
      case 'gL': return v * 1000;
    }
    return NaN;
  }

  function updateDil() {
    const c1 = parseNum(dEl.c1.value), c2 = parseNum(dEl.c2.value), v2 = parseNum(dEl.v2.value);
    const mw = parseNum(dEl.mw.value);
    const eq = parseNum(dEl.eq.value) || 1;
    const needMw = ['M', 'mM', 'N'].includes(dEl.c1u.value) || ['M', 'mM', 'N'].includes(dEl.c2u.value);
    const R = dEl.out;
    if (needMw && !(mw > 0)) {
      R.innerHTML = `<div class="res-line muted">M·mM·N 단위를 쓰려면 분자량(g/mol)을 입력하세요.</div>`;
      return;
    }
    if (!(c1 > 0) || !(c2 >= 0) || !(v2 > 0)) {
      R.innerHTML = `<div class="res-line muted">C₁, C₂, V₂를 입력하면 필요한 원액 부피가 계산됩니다.</div>`;
      return;
    }
    const a = toMgL(c1, dEl.c1u.value, mw, eq);
    const b = toMgL(c2, dEl.c2u.value, mw, eq);
    if (!isFinite(a) || !isFinite(b)) {
      R.innerHTML = `<div class="res-line muted">단위 환산에 필요한 값을 확인하세요.</div>`;
      return;
    }
    if (b > a) {
      R.innerHTML = `<div class="res-line warn">C₂가 C₁보다 큽니다. 희석으로는 농도를 높일 수 없습니다.</div>`;
      return;
    }
    const v2mL = dEl.v2u.value === 'L' ? v2 * 1000 : v2;
    const V1 = (b * v2mL) / a;
    const fold = V1 > 0 ? v2mL / V1 : NaN;
    const solvent = v2mL - V1;
    R.innerHTML =
      `<div class="dil-line">
         <div class="dil-kicker">취할 원액 V₁</div>
         <div class="dil-value">${grp(V1, 4)}<span>mL</span></div>
         <div class="dil-sub">${grp(V1 / 1000, 4)} L · ${grp(fold, 4)}배 희석</div>
       </div>
       <p class="res-sentence">원액 <b>${grp(V1, 4)} mL</b>에 용매를 더해 <b>${grp(v2, 6)} ${dEl.v2u.value === 'L' ? 'L' : 'mL'}</b>로 맞추세요. (가할 용매 약 <b>${grp(solvent, 4)} mL</b>)</p>
       <div class="res-grid three">
         <div><span>C₁ × V₁</span><b>${grp(c1 * V1, 4)}</b><em>${UNIT_LABEL[dEl.c1u.value]}·mL</em></div>
         <div><span>C₂ × V₂</span><b>${grp(c2 * v2mL, 4)}</b><em>${UNIT_LABEL[dEl.c2u.value]}·mL</em></div>
         <div><span>농도 환산</span><b>${grp(a, 4)}</b><em>mg/L (= ppm)</em></div>
       </div>`;
  }
  [dEl.c1, dEl.c2, dEl.v2, dEl.mw, dEl.eq].forEach((n) => n.addEventListener('input', updateDil));
  [dEl.c1u, dEl.c2u, dEl.v2u].forEach((n) => n.addEventListener('change', updateDil));

  /* ═════════ ③ 단위 환산 카드 ═════════ */
  function factorOf(u, mw) {
    if (typeof u.f === 'number') return u.f;
    if (typeof u.f === 'string') {
      const expr = u.f.replace(/\bmw\b/g, '(' + mw + ')');
      try { return Function('"use strict";return (' + expr + ')')(); } catch (e) { return NaN; }
    }
    return NaN;
  }
  function tempToK(v, u) {
    if (u === '℃') return v + 273.15;
    if (u === 'K') return v;
    return ((v - 32) * 5) / 9 + 273.15;
  }
  function kToTemp(k, u) {
    if (u === '℃') return k - 273.15;
    if (u === 'K') return k;
    return ((k - 273.15) * 9) / 5 + 32;
  }

  const unitGrid = $('#unitGrid');
  UNIT_GROUPS.forEach((g) => {
    const card = document.createElement('section');
    card.className = 'card unit-card';
    card.innerHTML =
      `<div class="card-head">
         <h3 class="unit-title">${esc(g.title)}</h3>
         <button type="button" class="link-btn" data-reset>초기화</button>
       </div>
       <p class="unit-desc">${esc(g.desc)}</p>` +
      (g.needsMw ? `<label class="field mw-row"><span class="f-label">분자량 <em>g/mol</em></span>
          <input class="mw-in" type="text" inputmode="decimal" value="58.44" autocomplete="off" aria-label="분자량"></label>` : '') +
      `<div class="urows">` +
      g.units.map((u, i) =>
        `<label class="urow">
           <span class="u-unit">${esc(u.u)}${u.note ? `<em>${esc(u.note)}</em>` : ''}</span>
           <input type="text" inputmode="decimal" autocomplete="off" data-i="${i}" aria-label="${esc(g.title)} ${esc(u.u)}">
         </label>`).join('') +
      `</div>` +
      (g.note ? `<p class="unit-note">${esc(g.note)}</p>` : '');
    unitGrid.appendChild(card);

    const mwIn = card.querySelector('.mw-in');
    const inputs = Array.from(card.querySelectorAll('.urow input'));

    function mwVal() {
      if (!g.needsMw) return 1;
      const v = parseNum(mwIn.value);
      return v > 0 ? v : NaN;
    }
    function convert(srcIdx, raw) {
      const src = inputs[srcIdx];
      const v = parseNum(raw);
      const mw = mwVal();
      if (g.needsMw && !(mw > 0)) {
        inputs.forEach((n, i) => { if (i !== srcIdx) n.value = ''; });
        return;
      }
      if (!isFinite(v)) {
        inputs.forEach((n, i) => { if (i !== srcIdx) n.value = ''; });
        return;
      }
      if (g.kind === 'temp') {
        const k = tempToK(v, g.units[srcIdx].u);
        inputs.forEach((n, i) => {
          if (i === srcIdx) return;
          n.value = fieldNum(kToTemp(k, g.units[i].u), g.sig);
        });
        return;
      }
      const fs = factorOf(g.units[srcIdx], mw);
      if (!isFinite(fs)) return;
      const base = v * fs;
      inputs.forEach((n, i) => {
        if (i === srcIdx) return;
        const f = factorOf(g.units[i], mw);
        n.value = isFinite(f) && f !== 0 ? fieldNum(base / f, g.sig) : '';
      });
    }

    inputs.forEach((inp, i) => {
      inp.addEventListener('input', () => convert(i, inp.value));
    });
    if (mwIn) mwIn.addEventListener('input', () => {
      const typed = inputs.find((n) => n.value !== '');
      const idx = typed ? inputs.indexOf(typed) : 0;
      convert(idx, typed ? typed.value : '');
    });
    card.querySelector('[data-reset]').addEventListener('click', () => {
      inputs.forEach((n) => { n.value = ''; });
      const di = g.units.findIndex((u) => u.u === g.defaultUnit);
      const idx = di >= 0 ? di : 0;
      inputs[idx].value = g.defaultValue;
      if (mwIn) mwIn.value = '58.44';
      convert(idx, g.defaultValue);
    });

    // 초기값
    const start = Math.max(0, g.units.findIndex((u) => u.u === g.defaultUnit));
    inputs[start].value = g.defaultValue;
    convert(start, g.defaultValue);
  });

  /* 기체 농도 카드 */
  const gas = {
    mw: $('#gasMw'), ppm: $('#gasPpm'), mg: $('#gasMg'), hint: $('#gasHint')
  };
  function gasFromPpm() {
    const mw = parseNum(gas.mw.value), ppm = parseNum(gas.ppm.value);
    const mv = MOLAR_VOLUME[state.gasStd];
    if (!(mw > 0) || !isFinite(ppm)) { gas.mg.value = ''; return; }
    gas.mg.value = fieldNum((ppm * mw) / mv, 6);
  }
  function gasFromMg() {
    const mw = parseNum(gas.mw.value), mg = parseNum(gas.mg.value);
    const mv = MOLAR_VOLUME[state.gasStd];
    if (!(mw > 0) || !isFinite(mg)) { gas.ppm.value = ''; return; }
    gas.ppm.value = fieldNum((mg * mv) / mw, 6);
  }
  function gasHint() {
    const mv = MOLAR_VOLUME[state.gasStd];
    gas.hint.textContent = `1 atm 기준 몰부피 ${mv} L/mol (${state.gasStd}℃) · mg/m³ = ppm × 분자량 ÷ ${mv}`;
  }
  gas.ppm.addEventListener('input', gasFromPpm);
  gas.mg.addEventListener('input', gasFromMg);
  gas.mw.addEventListener('input', () => { gasFromPpm(); gasHint(); });
  $('#gasStd').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-std]');
    if (!b) return;
    state.gasStd = b.dataset.std;
    $$('#gasStd button').forEach((x) => {
      const on = x === b;
      x.classList.toggle('on', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    gasHint(); gasFromPpm();
  });

  /* ───────── 초기화 ───────── */
  renderPresets();
  setMode('liquid', true);
  updateDil();
  gasHint();
  gasFromPpm();
})();
