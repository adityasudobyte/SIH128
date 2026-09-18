import { chromium } from 'playwright';

async function run() {
  const browser = await chromium.launch({ headless: true });
  
  // Mobile viewport matching Android 412x915 (Gemini Reference Image aspect ratio)
  const mobileContext = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2
  });
  const page = await mobileContext.newPage();

  console.log('1. Authenticating as Farmer...');
  const resp = await page.request.post('http://localhost:5000/api/auth/verify-otp', {
    data: {
      phone: '+919830112235',
      otp: '123456',
      role: 'farmer',
      district: 'Pune'
    }
  });
  const authData = await resp.json();

  await page.goto('http://localhost:5173/login');
  await page.evaluate((data) => {
    localStorage.setItem('pashu_token', data.token);
    localStorage.setItem('pashu_user', JSON.stringify(data.user));
    localStorage.setItem('pashu_role', 'farmer');
    localStorage.setItem('pashu-theme', 'light');
  }, authData);

  console.log('2. Capturing Screen 1: /report (Mobile with real animal photos, 15 symptoms, age, tag, days onset, location)...');
  await page.goto('http://localhost:5173/report');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'gemini_verified_screen1_report.png', fullPage: true });

  console.log('3. Capturing Screen 2: /report-result (Mobile)...');
  await page.goto('http://localhost:5173/report-result');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'gemini_verified_screen2_result.png', fullPage: true });

  console.log('4. Capturing Screen 3: /my-herd (Mobile with summary metrics)...');
  await page.goto('http://localhost:5173/my-herd');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'gemini_verified_screen3_herd.png', fullPage: true });

  console.log('4b. Opening Vaccination Log Modal to verify select text visibility...');
  await page.click('button:has-text("View Vaccination Log")');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'gemini_verified_screen3_vaccination_modal.png' });
  await page.click('button:has-text("✕")');

  console.log('5. Capturing Screen 4: /my-reports (Mobile with summary metrics and expanded case card)...');
  await page.goto('http://localhost:5173/my-reports');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'gemini_verified_screen4_reports.png', fullPage: true });

  await browser.close();
  console.log('All screens captured successfully!');
}

run().catch(console.error);
