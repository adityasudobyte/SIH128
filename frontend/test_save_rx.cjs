const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:5173');
  await page.evaluate(() => {
    localStorage.setItem('pashu_token', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw');
    localStorage.setItem('pashu_user', JSON.stringify({ id: 51, name: 'Dr. Rajesh Kulkarni', role: 'vet', district: 'Pune', block: 'Haveli' }));
  });
  await page.goto('http://localhost:5173/cases/MH-2026-REP-0210');
  await page.waitForTimeout(2000);

  // Wait for case to load
  await page.waitForSelector('text=Veterinary Clinical e-Prescription (Rx)', { timeout: 10000 });
  console.log('Case loaded');

  // Click quick formulation
  const fmdBtn = page.locator('button:has-text("FMD Antiseptic")').first();
  if (await fmdBtn.count() > 0) {
    await fmdBtn.click();
    console.log('Clicked quick formulation');
  } else {
    // Fill textarea directly if button not found
    await page.fill('textarea[placeholder*="Type prescribed medicines"]', 'Rx: Meloxicam 0.5 mg/kg SC OD x 3 days; KMnO4 oral wash.');
    console.log('Filled textarea directly');
  }
  await page.waitForTimeout(500);

  // Click Save Prescription
  const saveBtn = page.locator('button:has-text("Save Prescription")').first();
  await saveBtn.click();
  console.log('Clicked Save Prescription');
  await page.waitForTimeout(2500);

  // Scroll to Prescriptions section
  await page.evaluate(() => {
    const scroller = document.querySelector('#app-main-scroller') || window;
    if (scroller.scrollTo) scroller.scrollTo({ top: 1000, behavior: 'instant' });
    else scroller.scrollTop = 1000;
  });
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/case_detail_saved_prescription.png' });
  await browser.close();
  console.log('Saved case_detail_saved_prescription.png successfully');
})();
