const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('1. Testing RBAC redirection for unauthenticated user...');
  await page.goto('http://localhost:5173/dashboard');
  await page.waitForTimeout(2000);
  console.log('Redirected URL:', page.url());
  const isRedirectedToLogin = page.url().includes('/login');
  console.log('RBAC Protection Working:', isRedirectedToLogin);
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_rbac_redirect.png' });

  console.log('2. Authenticating as Veterinary Officer...');
  await page.goto('http://localhost:5173/login?role=vet');
  await page.waitForTimeout(1500);
  const demoVetBtn = page.locator('button:has-text("Dr. Rajesh Kulkarni")').first();
  if (await demoVetBtn.count() > 0) {
    await demoVetBtn.click();
    await page.waitForTimeout(2500);
  } else {
    await page.evaluate(() => {
      localStorage.setItem('pashu_token', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw');
      localStorage.setItem('pashu_user', JSON.stringify({ id: 51, name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)', role: 'vet', district: 'Pune', block: 'Haveli' }));
    });
    await page.goto('http://localhost:5173/dashboard');
    await page.waitForTimeout(2000);
  }

  console.log('3. Capturing Dashboard with new White Telemetry Sidebar & Mini-Map...');
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_dashboard_white_sidebar.png' });

  console.log('4. Testing Case Registry with Narrow/Collapsed Sidebar...');
  await page.goto('http://localhost:5173/cases');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_cases_expanded_sidebar.png' });

  // Click logo to collapse sidebar
  const logoArea = page.locator('aside >> text=PashuRaksha').first();
  await logoArea.click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_cases_collapsed_sidebar.png' });

  console.log('5. Capturing Landing Page with clean dark text contrast...');
  await page.goto('http://localhost:5173/');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/test_landing_contrast.png' });

  await browser.close();
  console.log('All enhancement verification screenshots captured successfully!');
})();
