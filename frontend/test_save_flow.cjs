const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:5173');
  await page.evaluate(() => {
    localStorage.setItem('pashu_token', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw');
    localStorage.setItem('pashu_user', JSON.stringify({ id: 51, name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)', role: 'vet', district: 'Pune', block: 'Haveli' }));
  });
  await page.goto('http://localhost:5173/cases/MH-2026-REP-0210');
  await page.waitForTimeout(2000);

  // Click quick formulation
  const fmdBtn = page.getByText('+ FMD Antiseptic');
  await fmdBtn.click();
  console.log('Clicked quick formulation');
  await page.waitForTimeout(500);

  // Take screenshot before save
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/case_detail_before_save.png' });

  // Click Save Prescription
  const saveBtn = page.locator('button:has-text("Save Prescription")');
  await saveBtn.click();
  console.log('Clicked Save Prescription');
  await page.waitForTimeout(2000);

  // Take screenshot after save
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/case_detail_after_save.png' });
  await browser.close();
  console.log('Completed successfully!');
})();
