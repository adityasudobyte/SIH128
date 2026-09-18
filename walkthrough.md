# Farmer UI Full Requirements & Verification Walkthrough

We have integrated the complete backend requirements alongside the exact Gemini reference designs from [designs](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/designs).

---

## 1. All 15 ML Server Symptoms in Sickness Reporting (`/report`)
- **Backend Model Requirement**: The server ML engine (`backend/services/mlService.js`) evaluates 15 syndromic features:
  `fever`, `mouth_blisters`, `hoof_blisters`, `lameness`, `salivation` (drooling), `skin_nodules`, `swelling`, `nasal_discharge`, `eye_discharge`, `diarrhea`, `coughing`, `breathing_issues`, `reduced_feed`, `lethargy`, `milk_drop`.
- **Reference Image**: [`designs/03_farmer_report_form.jpg`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/designs/03_farmer_report_form.jpg)
- **Verified Standard View**: [`gemini_verified_screen1_report.png`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/frontend/gemini_verified_screen1_report.png)
- **Verified Expanded 15 Symptoms**: [`gemini_verified_screen1_all15_symptoms.png`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/frontend/gemini_verified_screen1_all15_symptoms.png)

### Features Implemented:
1. **15 Symptoms Support**: All 15 symptoms can be selected and sent to `POST /api/reports` in `payload.symptoms`.
2. **Design Integrity**: The primary 4 symptoms (`Fever`, `Mouth Ulcers`, `Lameness`, `Drooling`) match the 2x2 card layout from the mockup. Clicking `▼ अधिक लक्षणे निवडा (सर्व 15 लक्षणे उपलब्ध) / Show All 15 Symptoms` seamlessly expands to all 15 in the same clean tactile style.
3. **Live GPS Detection**: Real device coordinates fetched via `navigator.geolocation` or populated from farmer profile with manual re-detect action.

---

## 2. Live Vet Messages (`vet_notes`) in Past Reports (`/my-reports`)
- **Backend Requirement**: When a veterinarian attends a case, updates status (`PATCH /api/reports/:id/status`), or writes notes in `vet_notes`, that message must appear on that specific report for the farmer.
- **Reference Image**: [`designs/06_farmer_reports.jpg`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/designs/06_farmer_reports.jpg)
- **Verified Live Capture**: [`gemini_verified_screen4_reports.png`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/frontend/gemini_verified_screen4_reports.png)

### Features Implemented:
1. **Live Database Integration**: Calls `api.getReports()` on mount to pull real reports filed by the logged-in farmer.
2. **Prominent Doctor's Remark Banner**:
   Displays the attending veterinarian's name and exact note:
   > 👨‍⚕️ **पशुवैद्यकीय डॉक्टरांचा संदेश (Doctor's Remark): Dr. R. Kulkarni (MVSc)**  
   > *"Oral wash with potassium permanganate (0.01%) BID. Keep animal isolated in ventilated shed. Administer prescribed anti-inflammatory. Follow-up visit scheduled in 48 hours."*
3. **Prescription Rx Modal**:
   Clicking `Download Official Prescription Rx` opens an official veterinary prescription certificate displaying case details, diagnosis, doctor's advice, and prescribed pharmacotherapy.

---

## 3. Live Herd Registry & Vaccination Tracking (`/my-herd`)
- **Reference Image**: [`designs/05_farmer_herd.jpg`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/designs/05_farmer_herd.jpg)
- **Verified Live Capture**: [`gemini_verified_screen3_herd.png`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/frontend/gemini_verified_screen3_herd.png)

### Features Implemented:
1. **Live Database Syncing**: Pulls registered herd animals via `api.getHerds()`.
2. **Persistent Animal Addition**: "+ Add New Animal" persists new cattle/buffalo/goat entries to `POST /api/animals`.
3. **Interactive Vaccination Log**: Clicking `View Vaccination Log` opens the vaccination history modal displaying previous doses (FMD, HS-BQ, LSD) and lets the user log new doses via `api.addVaccinationRecord()`.

---

## 4. Preliminary Assessment Dossier (`/report-result`)
- **Reference Image**: [`designs/04_farmer_result.jpg`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/designs/04_farmer_result.jpg)
- **Verified Live Capture**: [`gemini_verified_screen2_result.png`](file:///c:/Users/akash/OneDrive/Desktop/sih2026winner/frontend/gemini_verified_screen2_result.png)
- **Features Implemented**:
  - Donut confidence ring with dynamic percentage from ML model.
  - DIVA Vaccine Breakthrough badge.
  - Immediate care directives and one-tap 1962 hotline connection.
