/* 화공 계산기 — 시약 프리셋 & 단위 정의 */
'use strict';

/* ── 시판 원액 / 고체 시약 프리셋 ─────────────────────────────
   mw      : 분자량 g/mol
   purity  : 대표 순도 %
   density : 비중 g/mL (액체만)
   eq      : 가수(당량수) eq/mol
   grade   : 시약 병에 흔히 적힌 등급 표기
   range   : 실제 시판 순도 범위 안내 */
const REAGENTS = [
  { id:'h2so4',  name:'황산',       formula:'H₂SO₄',  mw:98.08,  purity:98,   density:1.84,  eq:2, solid:false, range:'95~98%', grade:'진한 황산' },
  { id:'hcl',    name:'염산',       formula:'HCl',    mw:36.46,  purity:37,   density:1.18,  eq:1, solid:false, range:'35~37%', grade:'진한 염산' },
  { id:'hno3',   name:'질산',       formula:'HNO₃',   mw:63.01,  purity:70,   density:1.41,  eq:1, solid:false, range:'60~70%', grade:'진한 질산' },
  { id:'h3po4',  name:'인산',       formula:'H₃PO₄',  mw:98.00,  purity:85,   density:1.69,  eq:3, solid:false, range:'85%',    grade:'농 인산' },
  { id:'ch3cooh',name:'아세트산',   formula:'CH₃COOH',mw:60.05,  purity:99.7, density:1.05,  eq:1, solid:false, range:'99.7%',  grade:'빙초산' },
  { id:'h2o2',   name:'과산화수소', formula:'H₂O₂',   mw:34.01,  purity:30,   density:1.11,  eq:2, solid:false, range:'30~35%', grade:'시판 과산화수소' },
  { id:'nh3',    name:'암모니아수', formula:'NH₃',    mw:17.03,  purity:28,   density:0.90,  eq:1, solid:false, range:'28%',    grade:'진한 암모니아수' },
  { id:'naoh',   name:'수산화나트륨',formula:'NaOH',  mw:40.00,  purity:98,   density:2.13,  eq:1, solid:true,  range:'97~99%', grade:'펠릿' },
  { id:'koh',    name:'수산화칼륨', formula:'KOH',    mw:56.11,  purity:85,   density:2.04,  eq:1, solid:true,  range:'85~90%', grade:'펠릿' },
  { id:'ipa',    name:'이소프로필알코올', formula:'IPA (C₃H₈O)', mw:60.10, purity:99.5, density:0.786, eq:1, solid:false, range:'99.5%', grade:'IPA' },
  { id:'acetone',name:'아세톤',     formula:'C₃H₆O',  mw:58.08,  purity:99.5, density:0.784, eq:1, solid:false, range:'99.5%', grade:'아세톤' },
  { id:'methanol',name:'메탄올',    formula:'CH₃OH',  mw:32.04,  purity:99.8, density:0.792, eq:1, solid:false, range:'99.8%', grade:'메탄올' },
  { id:'ethanol',name:'에탄올',     formula:'C₂H₅OH', mw:46.07,  purity:99.5, density:0.789, eq:1, solid:false, range:'99.5%', grade:'무수 에탄올' },
  /* 목표 농도용 기준 물질 */
  { id:'nacl',   name:'염화나트륨', formula:'NaCl',   mw:58.44,  purity:99.5, density:2.16,  eq:1, solid:true,  range:'99.5%',  grade:'분말·결정' },
  { id:'kcl',    name:'염화칼륨',   formula:'KCl',    mw:74.55,  purity:99.5, density:1.98,  eq:1, solid:true,  range:'99.5%',  grade:'분말·결정' },
  { id:'cuso4',  name:'황산구리(II) 오수화물', formula:'CuSO₄·5H₂O', mw:249.68, purity:99, density:2.29, eq:2, solid:true, range:'99%', grade:'결정' }
];

/* ── 선형 단위 묶음 ──────────────────────────────────────────
   factor : 기준 단위로 바꾸는 배수 (value × factor = base) */
const UNIT_GROUPS = [
  {
    id:'conc',
    title:'용액 농도',
    desc:'1 % (w/v) = 10 g/L = 10,000 ppm = 10,000,000 ppb',
    note:'%(w/v) 기준입니다. %(w/w) 용액은 밀도(g/mL)를 곱해 g/L로 바꾼 뒤 넣으세요.',
    base:'mg/L',
    defaultUnit:'%',
    defaultValue:'1',
    sig:7,
    units:[
      { u:'% (w/v)', f:10000, note:'g/100 mL' },
      { u:'g/L',     f:1000 },
      { u:'mg/L',    f:1, note:'= ppm' },
      { u:'μg/mL',   f:1, note:'= mg/L' },
      { u:'ppm',     f:1 },
      { u:'ppb',     f:0.001 }
    ]
  },
  {
    id:'pressure',
    title:'압력 · 진공',
    desc:'1 atm = 101,325 Pa = 760 Torr = 1.01325 bar = 14.696 psi',
    base:'Pa',
    defaultUnit:'atm',
    defaultValue:'1',
    sig:6,
    units:[
      { u:'Pa',    f:1 },
      { u:'kPa',   f:1e3 },
      { u:'MPa',   f:1e6 },
      { u:'bar',   f:1e5 },
      { u:'mbar',  f:100 },
      { u:'atm',   f:101325 },
      { u:'Torr',  f:101325/760, note:'= mmHg' },
      { u:'psi',   f:6894.757293168 }
    ]
  },
  {
    id:'flow',
    title:'가스 유량',
    desc:'SCCM · SLM · mL/min · LPM · m³/h · CFM',
    note:'SCCM·SLM·LPM은 표준상태 기준 체적유량으로 수치를 맞춘 값입니다. CFM(실제 체적)과 비교할 때는 온도·압력 보정이 필요합니다.',
    base:'mL/min',
    defaultUnit:'SCCM',
    defaultValue:'1000',
    sig:6,
    units:[
      { u:'SCCM',   f:1, note:'= mL/min (표준)' },
      { u:'SLM',    f:1000 },
      { u:'mL/min', f:1 },
      { u:'LPM',    f:1000 },
      { u:'m³/h',   f:1000000/60 },
      { u:'CFM',    f:28316.846592, note:'ft³/min' }
    ]
  },
  {
    id:'temp',
    title:'온도',
    desc:'℃ · K · ℉ — 절대온도는 0 K = −273.15℃',
    base:'K',
    kind:'temp',
    defaultUnit:'℃',
    defaultValue:'25',
    sig:7,
    units:[
      { u:'℃', f:1 },
      { u:'K',  f:1 },
      { u:'℉', f:1 }
    ]
  },
  {
    id:'visc',
    title:'점도 (동점도 제외)',
    desc:'1 Pa·s = 1,000 cP = 10 P',
    base:'Pa·s',
    defaultUnit:'cP',
    defaultValue:'1',
    sig:6,
    units:[
      { u:'cP',     f:1e-3, note:'= mPa·s' },
      { u:'mPa·s',  f:1e-3 },
      { u:'Pa·s',   f:1 },
      { u:'P',      f:0.1 },
      { u:'kg/(m·s)', f:1 }
    ]
  },
  {
    id:'energy',
    title:'에너지',
    desc:'1 cal = 4.184 J · 1 kWh = 3.6 MJ',
    base:'J',
    defaultUnit:'kcal',
    defaultValue:'1',
    sig:7,
    units:[
      { u:'J',     f:1 },
      { u:'kJ',    f:1e3 },
      { u:'cal',   f:4.184 },
      { u:'kcal',  f:4184 },
      { u:'Wh',    f:3600 },
      { u:'kWh',   f:3.6e6 },
      { u:'BTU',   f:1055.05585262 }
    ]
  },
  {
    id:'volume',
    title:'부피',
    desc:'1 L = 1,000 mL · 1 m³ = 1,000 L',
    base:'L',
    defaultUnit:'L',
    defaultValue:'1',
    sig:7,
    units:[
      { u:'μL',      f:1e-6 },
      { u:'mL',      f:1e-3 },
      { u:'L',       f:1 },
      { u:'m³',      f:1000 },
      { u:'gal (US)',f:3.785411784 },
      { u:'fl oz (US)', f:0.0295735295625 }
    ]
  },
  {
    id:'mass',
    title:'질량 · 몰',
    desc:'분자량을 넣으면 mol ↔ g 이 함께 환산됩니다',
    note:'mol·mmol·μmol은 입력한 분자량 기준입니다.',
    base:'g',
    needsMw:true,
    defaultUnit:'g',
    defaultValue:'1',
    sig:7,
    units:[
      { u:'μg',   f:1e-6 },
      { u:'mg',   f:1e-3 },
      { u:'g',    f:1 },
      { u:'kg',   f:1000 },
      { u:'mol',  f:'mw' },
      { u:'mmol', f:'mw/1000' },
      { u:'μmol', f:'mw/1e6' }
    ]
  }
];

/* 몰부피 (1 atm) L/mol */
const MOLAR_VOLUME = { '25': 24.465, '0': 22.414 };
