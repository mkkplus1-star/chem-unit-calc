# 화학·공정 단위 환산 & 몰농도·ppm 희석 계산기 (chem-unit-calc)

현업 연구원·반도체/디스플레이 공정 엔지니어·화공/화학분석 수험생을 위한 정적 웹 계산기.
<https://mkkplus1-star.github.io/chem-unit-calc/>

## 기능

1. **용액 제조 계산기**
   - 시판 원액 13종 프리셋(황산·염산·질산·인산·아세트산·과산화수소·암모니아수·NaOH·KOH·IPA·아세톤·메탄올·에탄올 등) → 분자량·순도·비중·가수 자동 입력
   - 원액 몰농도 `M = 10 × 순도% × 비중 ÷ MW`, 노르말 `N = M × 가수`
   - 목표 M·mM·N·%·ppm·ppb·g/L + 목표 부피 → **"원액 X mL를 취해 증류수로 Y mL까지 정용"**
   - 고체 시약: 순도 보정 칭량 질량(g·mg)
2. **단순 희석 C₁V₁ = C₂V₂** — 농도 단위 자동 환산(M·mM·N·%·ppm·ppb·g/L), N 단위용 가수(당량수) 지원
3. **단위 환산** — 용액 농도(%(w/v)·g/L·mg/L·μg/mL·ppm·ppb), 압력/진공(Pa·kPa·MPa·bar·mbar·atm·Torr·psi), 가스 유량(SCCM·SLM·mL/min·LPM·m³/h·CFM), 온도(℃·K·℉), 점도(cP·Pa·s·P), 에너지(J·cal·kcal·Wh·kWh·BTU), 부피, 질량·몰, 기체 ppm ↔ mg/m³(0℃·25℃)

## 구조

```
index.html        SEO 메타 · JSON-LD(WebApplication/ScienceApplication, FAQPage) · UI
css/style.css     Pretendard 셀프호스팅, 반응형(데스크톱 2열 / 모바일 1열)
js/data.js        시약 프리셋, 단위 정의
js/app.js         계산 로직 및 실시간 환산
og-image.png      1200×630 OpenGraph 이미지
robots.txt, sitemap.xml
```

## 계산식

- 원액 몰농도: `M = (10 × purity[%] × density[g/mL]) / MW`
- 필요 원액 부피: `V₁[mL] = (mol) / M × 1000`
- 고체 칭량: `mass = (mol × MW) / (purity/100)`
- 기체 ppm→mg/m³: `mg/m³ = ppm × MW / V_m`, `V_m = 22.414 L/mol(0℃)`, `24.465 L/mol(25℃)`
- 압력 기준: 1 atm = 101,325 Pa = 760 Torr = 1.01325 bar = 14.696 psi

## 배포

GitHub Pages (main 브랜치 / 루트). 빌드 없음, 파일 그대로 서빙.
