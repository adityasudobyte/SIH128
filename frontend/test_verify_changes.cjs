const { chromium } = require('playwright');

const DEV_DEFAULT_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw';

(async () => {
  const browser = await chromium.launch({ headless: true });
  
  // 1. Verify Herd Lookup Page with Tukaram Shinde
  const vetContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const vetPage = await vetContext.newPage();
  
  await vetPage.goto('http://localhost:5173/login');
  await vetPage.evaluate((token) => {
    localStorage.setItem('pashu_token', token);
    localStorage.setItem('pashu_role', 'vet');
    localStorage.setItem('pashu_user', JSON.stringify({
      id: 51,
      name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)',
      role: 'vet',
      district: 'Pune',
      block: 'Haveli'
    }));
  }, DEV_DEFAULT_TOKEN);

  await vetPage.goto('http://localhost:5173/herds');
  await vetPage.waitForSelector('text=Sentinel Herd & Producer Biosecurity Registry', { timeout: 10000 });
  await vetPage.waitForTimeout(2000);

  // Search for Tukaram
  const searchInput = vetPage.locator('input[placeholder*="Search by Producer"]');
  await searchInput.fill('Tukaram');
  await vetPage.locator('button:has-text("Search")').click();
  await vetPage.waitForTimeout(1500);

  // Expand Tukaram's card if found
  const tukaramCard = vetPage.locator('text=Tukaram G. Shinde');
  if (await tukaramCard.count() > 0) {
    await tukaramCard.click();
    await vetPage.waitForTimeout(600);
  }

  // Scroll down to Tukaram's card to reveal the full livestock roster
  await vetPage.evaluate(() => {
    const el = document.evaluate("//*[contains(text(),'Tukaram G. Shinde')]", document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await vetPage.waitForTimeout(500);

  await vetPage.screenshot({ 
    path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_herds_tukaram.png', 
    fullPage: false 
  });
  console.log('Herds Tukaram screenshot taken');

  // 2. Farmer View (Mobile 412x915 to match user reference photos exactly)
  const farmerContext = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const farmerPage = await farmerContext.newPage();
  
  await farmerPage.goto('http://localhost:5173/login');
  await farmerPage.evaluate(() => {
    const farmerToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NDgsInJvbGUiOiJmYXJtZXIiLCJuYW1lIjoiUmFtZXNod2FyIEphZGhhdiAoU2hpdmFqaSBEYWlyeSBGYXJtKSIsInBob25lIjoiKzkxOTgzMDExMjIzNCIsImVtYWlsIjoiZmFybWVyLnB1bmVAcGFzaHVyYWtzaGEub3JnIiwiZGlzdHJpY3QiOiJQdW5lIiwiaWF0IjoxNzg5NzQwNTU0LCJleHAiOjE3OTIzMzI1NTR9.AgSRm-_H-k-ZarAtp3HcWxZ1nObfN3JEhIfhUg2tGrQ';
    localStorage.setItem('pashu_token', farmerToken);
    localStorage.setItem('pashu_role', 'farmer');
    localStorage.setItem('pashu_lang', 'en');
    localStorage.setItem('pashu_user', JSON.stringify({
      id: 48,
      name: 'Rameshwar Jadhav',
      phone: '+919830112234',
      role: 'farmer',
      district: 'Pune',
      village: 'Uruli Kanchan'
    }));
  });

  await farmerPage.goto('http://localhost:5173/my-reports');
  await farmerPage.waitForSelector('text=CAS-0207-2026', { timeout: 10000 });
  await farmerPage.waitForTimeout(1000);

  // Scroll down slightly so full card from top to action button is centered
  await farmerPage.evaluate(() => {
    window.scrollTo({ top: 340, behavior: 'instant' });
  });
  await farmerPage.waitForTimeout(500);

  await farmerPage.screenshot({ 
    path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_farmer_card_mobile.png', 
    fullPage: false 
  });
  console.log('Farmer card screenshot taken');

  // Open Prescription Modal
  const rxBtn = farmerPage.locator('button:has-text("Download Prescription")').first();
  await rxBtn.click();
  await farmerPage.waitForSelector('text=Official Digital Prescription', { timeout: 5000 });
  await farmerPage.waitForTimeout(1000);

  await farmerPage.screenshot({ 
    path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_farmer_rx_modal_mobile.png', 
    fullPage: false 
  });
  console.log('Farmer Rx modal screenshot taken');

  await browser.close();
  console.log('All verification screenshots captured successfully!');
})();
