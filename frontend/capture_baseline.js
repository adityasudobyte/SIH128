import { chromium } from 'playwright';

async function run() {
  const browser = await chromium.launch({ headless: true });
  
  // Test both mobile (matching Gemini screenshots 412x915) and desktop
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
  console.log('Auth response token received:', !!authData.token);

  await page.goto('http://localhost:5173/login');
  await page.evaluate((data) => {
    localStorage.setItem('pashu_token', data.token);
    localStorage.setItem('pashu_user', JSON.stringify(data.user));
    localStorage.setItem('pashu_role', 'farmer');
  }, authData);

  console.log('2. Capturing /report (Mobile)...');
  await page.goto('http://localhost:5173/report');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'baseline_report_mobile.png', fullPage: true });

  console.log('3. Capturing /my-herd (Mobile)...');
  await page.goto('http://localhost:5173/my-herd');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'baseline_my_herd_mobile.png', fullPage: true });

  console.log('4. Capturing /my-reports (Mobile)...');
  await page.goto('http://localhost:5173/my-reports');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'baseline_my_reports_mobile.png', fullPage: true });

  console.log('5. Capturing /report-result (Mobile)...');
  await page.goto('http://localhost:5173/report-result');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'baseline_report_result_mobile.png', fullPage: true });

  await browser.close();
  console.log('Captured baseline screenshots successfully!');
}

run().catch(console.error);
