import { chromium } from 'playwright';
import path from 'path';

const outDir = 'C:\\Users\\akash\\.gemini\\antigravity-ide\\brain\\a66e7a51-7b08-40d6-8fde-515f8d17d2f6';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  // Set auth mock in localStorage so pages can render as veterinary officer
  await page.goto('http://localhost:5173');
  await page.evaluate(() => {
    localStorage.setItem('pashu_token', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw');
    localStorage.setItem('pashu_user', JSON.stringify({
      id: 51,
      name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)',
      role: 'vet',
      district: 'Pune',
      block: 'Haveli',
      qualification: 'B.V.Sc & A.H.'
    }));
  });

  const mainPages = [
    { name: 'landing', url: 'http://localhost:5173/' },
    { name: 'login', url: 'http://localhost:5173/login' },
    { name: 'dashboard', url: 'http://localhost:5173/dashboard' },
    { name: 'cases', url: 'http://localhost:5173/cases' },
    { name: 'map', url: 'http://localhost:5173/map' },
    { name: 'outbreaks', url: 'http://localhost:5173/outbreaks' },
    { name: 'herds', url: 'http://localhost:5173/herds' }
  ];

  for (const item of mainPages) {
    console.log(`Navigating to ${item.url}...`);
    try {
      await page.goto(item.url, { waitUntil: 'networkidle', timeout: 15000 });
    } catch (e) {
      console.warn(`Timeout/notice on ${item.url}: ${e.message}`);
    }
    await page.waitForTimeout(2000);
    const savePath = path.join(outDir, `page_${item.name}.png`);
    await page.screenshot({ path: savePath });
    console.log(`Saved screenshot to ${savePath}`);
  }

  // Now capture CaseDetail at top and middle (e-Prescription + Notes)
  console.log('Navigating to Case Detail...');
  try {
    await page.goto('http://localhost:5173/cases/MH-2026-REP-0206', { waitUntil: 'networkidle', timeout: 15000 });
  } catch (e) {
    console.warn(`Notice on case detail: ${e.message}`);
  }
  await page.waitForTimeout(2000);

  // Top view
  const topPath = path.join(outDir, 'page_case_detail_interactive_top.png');
  await page.screenshot({ path: topPath });
  console.log(`Saved screenshot to ${topPath}`);

  // Scroll to Prescriptions & Clinical Notes section
  await page.evaluate(() => {
    const scroller = document.querySelector('#app-main-scroller') || window;
    if (scroller.scrollTo) {
      scroller.scrollTo({ top: 1050, behavior: 'instant' });
    } else {
      scroller.scrollTop = 1050;
    }
  });
  await page.waitForTimeout(1000);
  const midPath = path.join(outDir, 'page_case_detail_interactive_actions.png');
  await page.screenshot({ path: midPath });
  console.log(`Saved screenshot to ${midPath}`);

  await browser.close();
  console.log('Finished capturing interactive screenshots successfully!');
}

main().catch(err => {
  console.error('Error during capture:', err);
  process.exit(1);
});
