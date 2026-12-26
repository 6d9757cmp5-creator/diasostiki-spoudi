// E1. Exercise only cancellation in a fresh context. Never start a real login.
export const returnPages = new Set([
  'oauth-callback.html', 'telegram-callback.html', 'contact-verification.html'
]);

export async function checkCancelledReturn(tab, address) {
  const local = new URL(address).origin;
  const home = new URL('index.html', address).href;
  let unexpected = false;
  await tab.route('**/*', route => {
    const req = route.request();
    if (new URL(req.url()).origin !== local || req.method() !== 'GET') {
      unexpected = true;
      return route.abort();
    }
    // Test the destination without launching the entire home page or its services.
    if (req.isNavigationRequest() && req.url() === home) {
      return route.fulfill({ contentType: 'text/html', body: '<title>Home</title>' });
    }
    return route.fallback();
  });
  const response = await tab.goto(address + '?error=cancelled#cancelled', { waitUntil: 'load', timeout: 45000 });
  if (!response?.ok()) throw Error('Return page unavailable');
  const status = tab.getByRole('status').filter({ hasText: 'δεν ολοκληρώθηκε' });
  await status.waitFor({ timeout: 8000 });
  if (tab.url() !== address) throw Error('Return address not cleared');
  if (await tab.evaluate(() => document.documentElement.scrollWidth > innerWidth)) {
    throw Error('Return page exceeds viewport');
  }
  const link = tab.getByRole('link', { name: 'Επιστροφή στην εφαρμογή', exact: true });
  await tab.keyboard.press('Tab');
  const ready = await link.evaluate(node => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return node === document.activeElement && box.height >= 44 && box.width >= 44 &&
      style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
  });
  if (!ready) throw Error('Return link has no visible keyboard focus or is too small');
  await Promise.all([
    tab.waitForURL(home, { timeout: 8000 }),
    tab.keyboard.press('Enter')
  ]);
  if (unexpected) throw Error('Cancellation attempted an external or non-GET request');
}
