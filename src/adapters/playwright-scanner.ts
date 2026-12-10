/**
 * ScannerTool on Playwright and axe-core: loads one allow-listed page in a real browser and scans it.
 *
 * - Every top-level navigation, redirect hop, meta refresh and location change goes through
 *   `hooks.checkNavigation` (via request interception) before it is allowed to leave the browser. A denial
 *   aborts the request and the scan; the guard then throws the denial whatever this adapter returns.
 * - It loads exactly the URL it is given. It never follows links and never crawls.
 * - Subresource requests to private or loopback addresses are refused (no page may probe the local network).
 * - Each scan uses its own browser context, which is discarded afterwards.
 */

import { ToolError } from '../errors';
import type { ScanHooks, ScanRequest, ScanResult, ScannerTool } from '../types';
import { ArtifactStore } from './artifact-store';
import { isPrivateHost, launchBrowser, mapNavigationError, newContext, newId, runAxe, type BrowserOptions } from './browser-common';

export class PlaywrightScanner implements ScannerTool {
  constructor(
    private readonly store: ArtifactStore,
    private readonly opts: BrowserOptions = {},
    private readonly now: () => Date = () => new Date(),
  ) {}

  async scan(req: ScanRequest, hooks: ScanHooks): Promise<ScanResult> {
    const browser = await launchBrowser(this.opts);
    const context = await newContext(browser, req.viewport);
    const timeout = this.opts.navigationTimeoutMs ?? 30_000;
    const chain: string[] = [req.url];
    let denied = false;
    try {
      const page = await context.newPage();
      page.setDefaultNavigationTimeout(timeout);
      await page.route('**/*', async (route) => {
        const request = route.request();
        const url = request.url();
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
          const from = chain[chain.length - 1] ?? req.url;
          if (url !== from) chain.push(url);
          if (!hooks.checkNavigation(from, url).allowed) {
            denied = true;
            await route.abort('blockedbyclient');
            return;
          }
          // The browser follows redirects on its own without asking us again, so fetch this hop without
          // following, check where it points, and only then hand the redirect to the browser (which makes
          // a new request that comes back through this handler).
          let hop;
          try {
            hop = await route.fetch({ maxRedirects: 0 });
          } catch {
            await route.abort('failed');
            return;
          }
          const location = hop.status() >= 300 && hop.status() < 400 ? hop.headers()['location'] : undefined;
          if (location !== undefined) {
            let next: string;
            try {
              next = new URL(location, url).toString();
            } catch {
              denied = true;
              await route.abort('blockedbyclient');
              return;
            }
            if (!hooks.checkNavigation(url, next).allowed) {
              denied = true;
              await route.abort('blockedbyclient');
              return;
            }
            chain.push(next);
          }
          await route.fulfill({ response: hop });
          return;
        } else {
          try {
            if (isPrivateHost(new URL(url).hostname)) {
              await route.abort('blockedbyclient');
              return;
            }
          } catch {
            /* non-URL: let the browser decide */
          }
        }
        await route.continue();
      });

      let response;
      try {
        response = await page.goto(req.url, { waitUntil: 'load' });
      } catch (e) {
        if (denied) throw new ToolError('scan', 'NAVIGATION_FAILED', 'navigation was blocked by the allow-list', false);
        throw mapNavigationError('scan', e);
      }
      if (denied) throw new ToolError('scan', 'NAVIGATION_FAILED', 'navigation was blocked by the allow-list', false);
      if (response && response.status() >= 400) {
        throw new ToolError('scan', 'NAVIGATION_FAILED', `the page answered HTTP ${response.status()}`, false);
      }
      await page.evaluate('document.fonts && document.fonts.ready').catch(() => undefined);
      await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
      if (denied) throw new ToolError('scan', 'NAVIGATION_FAILED', 'navigation was blocked by the allow-list', false);

      const finalUrl = page.url();
      const axe = await runAxe(page, req.url, req.viewport, req.wcagTags, 'scan');
      const scanId = newId('scan');
      const png = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide', type: 'png' });
      const screenshot = this.store.put(`${scanId}-baseline-${req.viewport.name}.png`, png);
      return {
        scanId,
        requestedUrl: req.url,
        finalUrl,
        redirectChain: chain,
        viewport: req.viewport,
        axeVersion: axe.axeVersion,
        scannedAt: this.now().toISOString(),
        violations: axe.violations,
        screenshot,
      };
    } finally {
      await context.close().catch(() => undefined);
    }
  }
}
