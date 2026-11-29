#!/usr/bin/env python3
"""chem-unit-calc 로컬 검증: 계산 정확성 · 콘솔 에러 · 가로 넘침 · 스크린샷"""
import json, os, sys, threading, functools, re
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(os.path.dirname(__file__)))  # chem-unit-calc/
OUT = os.environ.get("SHOT_DIR", "/workspace/verification/chem-unit-calc")
os.makedirs(OUT, exist_ok=True)
PORT = 8765

LIVE = os.environ.get("BASE_URL", "").strip()
srv = None
if not LIVE:
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(SimpleHTTPRequestHandler, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = LIVE or f"http://127.0.0.1:{PORT}/"

results = []
def check(name, ok, detail=""):
    results.append({"test": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (" | " + str(detail) if detail else ""))

def num(txt):
    m = re.search(r"-?[\d,]+(?:\.\d+)?(?:×10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)?", txt or "")
    if not m: return None
    s = m.group(0).replace(",", "")
    s = re.sub(r"×10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)", lambda mm: "e" + str(int("".join({c:str(i) for i,c in enumerate("⁰¹²³⁴⁵⁶⁷⁸⁹")}[ch] for ch in mm.group(1)))), s)
    return float(s)

def card_for(page, title):
    cards = page.locator(".unit-card")
    for i in range(cards.count()):
        if cards.nth(i).locator(".unit-title").inner_text().strip() == title:
            return cards.nth(i)
    raise KeyError("card " + title)

def unit_value(page, group_title, unit):
    card = card_for(page, group_title)
    return card.locator('.urow input').nth(unit_index(page, group_title, unit)).input_value()

def unit_index(page, group_title, unit):
    card = card_for(page, group_title)
    labels = card.locator(".u-unit").all_inner_texts()
    for i, t in enumerate(labels):
        if t.strip().split("\n")[0].strip() == unit:
            return i
    raise KeyError(unit + " in " + group_title)

def run(pw):
    b = pw.chromium.launch()
    for label, vp in (("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})):
        ctx = b.new_context(viewport=vp, device_scale_factor=1 if label == "desktop" else 2,
                            is_mobile=(label == "mobile"), has_touch=(label == "mobile"))
        page = ctx.new_page()
        errors, failed = [], []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("requestfailed", lambda r: failed.append(r.url))
        resp = page.goto(BASE, wait_until="networkidle")
        check(f"{label}: HTTP 200", resp.status == 200, resp.status)

        # ── 1. 98% 황산 1M 1L ──
        page.locator(".chip", has_text="황산").first.click()
        page.wait_for_timeout(120)
        stock = page.locator("#stockM").inner_text()
        v1txt = page.locator("#prepResult .res-value").inner_text()
        v1 = num(v1txt)
        check(f"{label}: 원액 몰농도 18.39 M", abs(num(stock) - 18.39) < 0.02, stock)
        check(f"{label}: 1M 1L 필요 원액 ≈54.4 mL", v1 is not None and abs(v1 - 54.39) < 0.15, v1txt)
        sentence = page.locator("#prepResult .res-sentence").inner_text()
        check(f"{label}: 정용 문장 출력", "정용" in sentence and "mL" in sentence, sentence[:90])

        # ── 2. 고체 NaOH 0.1 M 500 mL: 2.0408 g / 0.98 = 2.0824 g ──
        page.locator("#modeSeg button[data-mode='solid']").first.click()
        page.locator(".chip", has_text="수산화나트륨").first.click()
        page.fill("#c2", "0.1"); page.select_option("#c2unit", "M")
        page.fill("#v2", "500"); page.select_option("#v2unit", "mL")
        page.wait_for_timeout(120)
        solidv = num(page.locator("#prepResult .res-value").inner_text())
        check(f"{label}: 고체 NaOH 0.1M 500mL = 2.041 g (순도 98%)", solidv is not None and abs(solidv - 2.0408) < 0.005, solidv)

        # ── 3. 액체 복귀 + 목표 ppm(100 ppm, 1 L → 5.44 mL) ──
        page.locator("#modeSeg button[data-mode='liquid']").first.click()
        page.locator(".chip", has_text="황산").first.click()
        page.fill("#c2", "100"); page.select_option("#c2unit", "ppm")
        page.fill("#v2", "1000"); page.select_option("#v2unit", "mL")
        page.wait_for_timeout(120)
        ppmv = num(page.locator("#prepResult .res-value").inner_text())
        # 100 mg/L * 1 L = 0.1 g pure / (0.98*1.84 g/mL)= 0.05547 mL --- 0.1/(1.8032)=0.05546 mL
        check(f"{label}: 100ppm 1L 황산 원액 ≈0.0555 mL", ppmv is not None and abs(ppmv - 0.0555) < 0.002, ppmv)

        # ── 단순 희석: 1% → 100 ppm, 1000 mL → V1=10 mL ──
        page.fill("#c1", "1"); page.select_option("#c1unit", "pct")
        page.fill("#c2d", "100"); page.select_option("#c2dunit", "ppm")
        page.fill("#vd2", "1000"); page.select_option("#vd2unit", "mL")
        page.wait_for_timeout(120)
        dv = num(page.locator("#dilResult .dil-value").inner_text())
        check(f"{label}: 희석 1%→100ppm V1=10 mL", dv is not None and abs(dv - 10) < 0.01, dv)

        # ── 희석 N 단위(가수 2): 0.1 N → 0.05 N 1 L = 500 mL ──
        page.fill("#c1", "0.1"); page.select_option("#c1unit", "N")
        page.fill("#c2d", "0.05"); page.select_option("#c2dunit", "N")
        page.fill("#eqDil", "2"); page.fill("#mwDil", "98.08")
        page.wait_for_timeout(120)
        dvN = num(page.locator("#dilResult .dil-value").inner_text())
        check(f"{label}: 0.1N→0.05N 1L 황산 V1=500 mL", dvN is not None and abs(dvN - 500) < 0.5, dvN)

        # ── 압력: 1 atm ──
        p_atm = unit_value(page, "압력 · 진공", "atm")
        check(f"{label}: 압력 기본 1 atm", abs(float(p_atm) - 1) < 1e-9, p_atm)
        tok = float(unit_value(page, "압력 · 진공", "Torr"))
        kpa = float(unit_value(page, "압력 · 진공", "kPa"))
        psi = float(unit_value(page, "압력 · 진공", "psi"))
        mbar = float(unit_value(page, "압력 · 진공", "mbar"))
        pa = float(unit_value(page, "압력 · 진공", "Pa"))
        check(f"{label}: 1 atm = 760 Torr", abs(tok - 760) < 1e-6, tok)
        check(f"{label}: 1 atm = 101.325 kPa", abs(kpa - 101.325) < 1e-6, kpa)
        check(f"{label}: 1 atm = 14.696 psi", abs(psi - 14.6959) < 1e-3, psi)
        check(f"{label}: 1 atm = 1013.25 mbar", abs(mbar - 1013.25) < 1e-6, mbar)
        check(f"{label}: 1 atm = 101325 Pa", abs(pa - 101325) < 1e-3, pa)

        # 진공: 0.001 Torr 입력 → Pa
        card = card_for(page, "압력 · 진공")
        ti = unit_index(page, "압력 · 진공", "Torr")
        card.locator(".urow input").nth(ti).fill("0.001")
        page.wait_for_timeout(80)
        pa2 = float(unit_value(page, "압력 · 진공", "Pa"))
        check(f"{label}: 0.001 Torr = 0.1333 Pa", abs(pa2 - 0.133322) < 1e-4, pa2)

        # ── 유량: 1000 SCCM = 1 SLM = 1 LPM ──
        slm = float(unit_value(page, "가스 유량", "SLM"))
        lpm = float(unit_value(page, "가스 유량", "LPM"))
        cfm = float(unit_value(page, "가스 유량", "CFM"))
        check(f"{label}: 1000 SCCM = 1 SLM", abs(slm - 1) < 1e-9, slm)
        check(f"{label}: 1000 SCCM = 1 LPM", abs(lpm - 1) < 1e-9, lpm)
        check(f"{label}: 1 LPM ≈ 0.0353 CFM", abs(cfm - 0.0353147) < 1e-5, cfm)

        # ── 온도 25℃ = 298.15 K = 77 ℉ ──
        k = float(unit_value(page, "온도", "K"))
        f = float(unit_value(page, "온도", "℉"))
        check(f"{label}: 25℃ = 298.15 K", abs(k - 298.15) < 1e-6, k)
        check(f"{label}: 25℃ = 77 ℉", abs(f - 77) < 1e-6, f)

        # ── 점도 / 에너지 ──
        pas = float(unit_value(page, "점도 (동점도 제외)", "Pa·s"))
        check(f"{label}: 1 cP = 0.001 Pa·s", abs(pas - 0.001) < 1e-12, pas)
        j = float(unit_value(page, "에너지", "J"))
        check(f"{label}: 1 kcal = 4184 J", abs(j - 4184) < 1e-6, j)

        # ── 용액 농도: 5% = 50,000 ppm = 50 g/L ──
        card_c = card_for(page, "용액 농도")
        card_c.locator(".urow input").nth(0).fill("5")
        page.wait_for_timeout(80)
        ppmC = float(unit_value(page, "용액 농도", "ppm"))
        gLc = float(unit_value(page, "용액 농도", "g/L"))
        ugC = float(unit_value(page, "용액 농도", "μg/mL"))
        check(f"{label}: 5% = 50,000 ppm", abs(ppmC - 50000) < 1e-6, ppmC)
        check(f"{label}: 5% = 50 g/L", abs(gLc - 50) < 1e-9, gLc)
        check(f"{label}: 1 ppm = 1 μg/mL", abs(ugC - 50000) < 1e-6, ugC)

        # ── 기체 ppm → mg/m³ ──
        page.fill("#gasMw", "17.03"); page.fill("#gasPpm", "10")
        page.wait_for_timeout(100)
        mg = float(page.input_value("#gasMg"))
        check(f"{label}: 10 ppm NH3(25℃) = 6.961 mg/m³", abs(mg - 6.9610) < 0.01, mg)
        page.locator("#gasStd button[data-std='0']").click()
        page.wait_for_timeout(100)
        mg0 = float(page.input_value("#gasMg"))
        check(f"{label}: 10 ppm NH3(0℃) = 7.598 mg/m³", abs(mg0 - 7.598) < 0.01, mg0)
        page.fill("#gasMw", "44.01"); page.fill("#gasPpm", "100")
        page.wait_for_timeout(80)
        mgc = float(page.input_value("#gasMg"))
        check(f"{label}: 100 ppm CO2(0℃) = 196.35 mg/m³", abs(mgc - 196.35) < 0.05, mgc)
        # 역방향
        page.fill("#gasMg", "1000")
        page.wait_for_timeout(80)
        ppmBack = float(page.input_value("#gasPpm"))
        check(f"{label}: mg/m³ → ppm 역산", abs(ppmBack - 509.4) < 0.6, ppmBack)

        # ── 단위 입력칸에 지수표기(e+)가 남지 않는지 ──
        expo = page.evaluate("""() => Array.from(document.querySelectorAll(".urow input, #gasPpm, #gasMg")).filter(n => /e[+-]/i.test(n.value) && Math.abs(parseFloat(n.value)) >= 1e-5).map(n => n.getAttribute("aria-label") + "=" + n.value)""")
        check(f"{label}: 단위 환산칸 지수표기 없음", len(expo) == 0, expo[:4])

        # ── 콘솔 / 네트워크 ──
        check(f"{label}: 콘솔 에러 0건", len(errors) == 0, errors[:3])
        check(f"{label}: 요청 실패 0건", len(failed) == 0, failed[:3])

        # ── 가로 넘침 ──
        over = page.evaluate("""() => {
            const de = document.documentElement;
            const wide = [];
            document.querySelectorAll('body *').forEach(n => {
                const r = n.getBoundingClientRect();
                if (r.width > 0 && r.right > window.innerWidth + 1 && getComputedStyle(n).position !== 'fixed') {
                    const s = getComputedStyle(n);
                    if (s.overflowX === 'auto' || s.overflowX === 'scroll') return;
                    wide.push(n.tagName + '.' + (n.className||'') + ' right=' + Math.round(r.right));
                }
            });
            return { sw: de.scrollWidth, iw: window.innerWidth, wide: wide.slice(0, 6) };
        }""")
        check(f"{label}: 가로 스크롤 없음 (scrollWidth={over['sw']} ≤ {over['iw']})",
              over["sw"] <= over["iw"] + 1, over["wide"])

        # ── 스크린샷 ──
        page.screenshot(path=os.path.join(OUT, f"{label}-top.png"))
        page.locator("#prepCard").screenshot(path=os.path.join(OUT, f"{label}-prep.png"))
        page.locator("#unitGrid").screenshot(path=os.path.join(OUT, f"{label}-units.png"))
        page.evaluate("window.scrollTo(0,0)")
        page.screenshot(path=os.path.join(OUT, f"{label}-full.png"), full_page=True)
        ctx.close()
    b.close()

with sync_playwright() as pw:
    run(pw)

if srv: srv.shutdown()
fails = [r for r in results if not r["ok"]]
print("\n== %d tests, %d failed ==" % (len(results), len(fails)))
with open(os.path.join(OUT, "results.json"), "w") as fh:
    json.dump(results, fh, ensure_ascii=False, indent=1)
sys.exit(1 if fails else 0)
