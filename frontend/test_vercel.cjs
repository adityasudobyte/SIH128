const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to vercel login...');
  await page.goto('https://pashuraksha-pearl.vercel.app/login?role=vet');
  await page.waitForTimeout(2000);

  const vetBtn = page.locator('button:has-text("Dr. Rajesh Kulkarni")');
  if (await vetBtn.count() > 0) {
    console.log('Clicking demo vet button...');
    await vetBtn.first().click();
    await page.waitForTimeout(3000);
  }

  console.log('Current URL:', page.url());
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/vercel_dashboard.png' });

  await page.goto('https://pashuraksha-pearl.vercel.app/map');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/vercel_map.png' });

  await page.goto('https://pashuraksha-pearl.vercel.app/cases');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'C:/Users/akash/.gemini/antigravity-ide/brain/a66e7a51-7b08-40d6-8fde-515f8d17d2f6/vercel_cases.png' });

  await browser.close();
  console.log('Done capturing vercel screenshots!');
})();
