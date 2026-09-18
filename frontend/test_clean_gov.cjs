const { chromium } = require('playwright');

const DEV_DEFAULT_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  
  await page.goto('http://localhost:5173/login');
  await page.evaluate((token) => {
    localStorage.clear();
    localStorage.setItem('pashu_token', token);
    localStorage.setItem('pashu_role', 'vet');
    localStorage.setItem('vet_sidebar_collapsed', 'true');
    localStorage.setItem('pashu_user', JSON.stringify({
      id: 51,
      name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)',
      role: 'vet',
      district: 'Pune',
      block: 'Haveli'
    }));
  }, DEV_DEFAULT_TOKEN);

  // 1. Capture Dashboard with clean government styling
  await page.goto('http://localhost:5173/dashboard');
  await page.waitForSelector('text=Veterinary Disease Surveillance & Tele-Triage Command', { timeout: 10000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ 
    path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/dashboard_clean_gov.png', 
    fullPage: false 
  });
  console.log('Dashboard clean gov screenshot taken');

  // 2. Capture Herds with clean government styling
  await page.goto('http://localhost:5173/herds');
  await page.waitForSelector('text=Sentinel Herd & Producer Biosecurity Registry', { timeout: 10000 });
  await page.waitForTimeout(1500);
  const searchInput = page.locator('input[placeholder*="Search by Producer"]');
  await searchInput.fill('Tukaram');
  await page.locator('button:has-text("Search")').click();
  await page.waitForTimeout(1000);
  const tukaramCard = page.locator('text=Tukaram G. Shinde');
  if (await tukaramCard.count() > 0) {
    await tukaramCard.click();
    await page.waitForTimeout(500);
  }
  await page.screenshot({ 
    path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/herds_clean_gov.png', 
    fullPage: false 
  });
  console.log('Herds clean gov screenshot taken');

  await browser.close();
})();
