const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  
  // 1. Capture Landing Page
  await page.goto('http://localhost:5173/');
  await page.waitForTimeout(2000);
  await page.screenshot({ 
    path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/current_landing_page.png', 
    fullPage: true 
  });
  console.log('Landing page screenshot taken');

  // 2. Capture Login Page
  await page.goto('http://localhost:5173/login');
  await page.waitForTimeout(2000);
  await page.screenshot({ 
    path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/current_login_page.png', 
    fullPage: true 
  });
  console.log('Login page screenshot taken');

  await browser.close();
})();
