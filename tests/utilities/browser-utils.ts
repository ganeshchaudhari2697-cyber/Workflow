/**
 * Browser Utilities for Authentication Testing
 * Provides common browser operations, wait strategies, and helper functions
 * Following enterprise-grade patterns with triple retry logic
 */

import { Page, Browser, BrowserContext, expect } from '@playwright/test';

/**
 * Retry wrapper for transient failures
 * Implements exponential backoff: 1s, 2s, 4s (max 3 retries)
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  context: string = ''
): Promise<T> {
  const delays = [1000, 2000, 4000];
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      console.log(`[Attempt ${attempt + 1}/${maxRetries}] ${context}`);
      return await fn();
    } catch (error) {
      if (attempt === maxRetries - 1) {
        console.error(`[FAILED] ${context} after ${maxRetries} attempts`);
        throw error;
      }
      const delay = delays[attempt];
      console.warn(`[RETRY] ${context} - Waiting ${delay}ms before retry`);
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw new Error(`Failed after ${maxRetries} retries: ${context}`);
}

/**
 * Multi-selector approach for selector healing
 * Tries multiple selectors in priority order
 */
export async function findElementByMultipleSelectors(
  page: Page,
  selectors: string[],
  timeout: number = 30000
) {
  for (const selector of selectors) {
    try {
      const element = page.locator(selector);
      await element.waitFor({ timeout });
      console.log(`✓ Found element using selector: ${selector}`);
      return element;
    } catch (e) {
      console.log(`✗ Selector not found: ${selector}`);
    }
  }
  throw new Error(`Element not found with any of the selectors: ${selectors.join(', ')}`);
}

/**
 * Safe page navigation with retry logic
 */
export async function safeNavigate(
  page: Page,
  url: string,
  waitUntil: 'load' | 'domcontentloaded' | 'networkidle' = 'networkidle'
): Promise<void> {
  await withRetry(
    () => page.goto(url, { waitUntil }),
    3,
    `Navigate to ${url}`
  );
}

/**
 * Wait for element with multiple strategies
 */
export async function waitForElement(
  page: Page,
  selector: string,
  timeout: number = 30000,
  state: 'attached' | 'visible' | 'hidden' | 'disabled' = 'visible'
): Promise<void> {
  await withRetry(
    () => page.locator(selector).waitFor({ state, timeout }),
    3,
    `Wait for element ${selector} to be ${state}`
  );
}

/**
 * Safe click with retry and auto-healing
 */
export async function safeClick(
  page: Page,
  selector: string,
  alternateSelectors: string[] = [],
  force: boolean = false
): Promise<void> {
  const allSelectors = [selector, ...alternateSelectors];
  const element = await findElementByMultipleSelectors(page, allSelectors);
  
  await withRetry(
    async () => {
      await element.click({ force, timeout: 10000 });
    },
    3,
    `Click element: ${selector}`
  );
}

/**
 * Safe fill with retry and validation
 */
export async function safeFill(
  page: Page,
  selector: string,
  value: string,
  alternateSelectors: string[] = []
): Promise<void> {
  const allSelectors = [selector, ...alternateSelectors];
  const element = await findElementByMultipleSelectors(page, allSelectors);

  await withRetry(
    async () => {
      await element.clear();
      await element.fill(value);
      // Verify the value was actually filled
      const filledValue = await element.inputValue();
      if (filledValue !== value) {
        throw new Error(`Fill verification failed: expected '${value}', got '${filledValue}'`);
      }
    },
    3,
    `Fill element ${selector} with '${value}'`
  );
}

/**
 * Take screenshot with automatic cleanup
 */
export async function takeScreenshot(
  page: Page,
  testContext: string,
  screenshotDir: string = './screenshots'
): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${screenshotDir}/${testContext}_${timestamp}.png`;
  
  try {
    await page.screenshot({ path: filename, fullPage: true });
    console.log(`✓ Screenshot saved: ${filename}`);
    return filename;
  } catch (error) {
    console.error(`✗ Failed to take screenshot: ${error}`);
    throw error;
  }
}

/**
 * Get all text content from element
 */
export async function getElementText(
  page: Page,
  selector: string
): Promise<string> {
  return await withRetry(
    () => page.locator(selector).textContent(),
    3,
    `Get text from ${selector}`
  );
}

/**
 * Check if element exists and is visible
 */
export async function isElementVisible(
  page: Page,
  selector: string,
  timeout: number = 5000
): Promise<boolean> {
  try {
    await page.locator(selector).waitFor({ state: 'visible', timeout });
    return true;
  } catch {
    return false;
  }
}

/**
 * Extract form validation requirements
 */
export async function extractFormFieldRequirements(
  page: Page,
  fieldSelector: string
): Promise<{
  required: boolean;
  pattern: string | null;
  minlength: number | null;
  maxlength: number | null;
  type: string | null;
  placeholder: string | null;
}> {
  const element = page.locator(fieldSelector).first();
  
  return {
    required: await element.evaluate((el: any) => el.required),
    pattern: await element.getAttribute('pattern'),
    minlength: parseInt((await element.getAttribute('minlength')) || '0'),
    maxlength: parseInt((await element.getAttribute('maxlength')) || '0'),
    type: await element.getAttribute('type'),
    placeholder: await element.getAttribute('placeholder'),
  };
}

/**
 * Execute form submission with state verification
 */
export async function submitForm(
  page: Page,
  submitButtonSelector: string,
  expectedNavigation: boolean = true
): Promise<void> {
  const navigationPromise = expectedNavigation ? page.waitForNavigation({ timeout: 30000 }) : null;
  
  await safeClick(page, submitButtonSelector);
  
  if (navigationPromise) {
    await navigationPromise;
  }
}

/**
 * Clear all form fields
 */
export async function clearAllFormFields(page: Page, formSelector: string): Promise<void> {
  const inputs = page.locator(`${formSelector} input`);
  const count = await inputs.count();
  
  for (let i = 0; i < count; i++) {
    await inputs.nth(i).clear();
  }
  console.log(`✓ Cleared ${count} form fields`);
}

/**
 * Get all error messages on page
 */
export async function getAllErrorMessages(
  page: Page,
  errorSelectors: string[] = [
    '.error',
    '.error-message',
    '[class*="error"]',
    '[role="alert"]',
    '.alert-danger'
  ]
): Promise<string[]> {
  const errors: string[] = [];
  
  for (const selector of errorSelectors) {
    try {
      const elements = page.locator(selector);
      const count = await elements.count();
      
      for (let i = 0; i < count; i++) {
        const text = await elements.nth(i).textContent();
        if (text) errors.push(text.trim());
      }
    } catch {
      // Selector not found, continue
    }
  }
  
  return [...new Set(errors)]; // Remove duplicates
}

/**
 * Verify page has loaded and is stable
 */
export async function verifyPageLoaded(
  page: Page,
  expectedTitle?: string
): Promise<void> {
  await page.waitForLoadState('networkidle');
  
  if (expectedTitle && (await page.title()) !== expectedTitle) {
    throw new Error(`Expected title: ${expectedTitle}, got: ${await page.title()}`);
  }
  console.log(`✓ Page loaded successfully`);
}

/**
 * Get page metrics for performance testing
 */
export async function getPageMetrics(page: Page): Promise<any> {
  return await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0] as any;
    return {
      domContentLoaded: navigation?.domContentLoadedEventEnd - navigation?.domContentLoadedEventStart,
      pageLoadTime: navigation?.loadEventEnd - navigation?.loadEventStart,
      timeToFirstByte: navigation?.responseStart - navigation?.requestStart,
    };
  });
}

/**
 * Monitor network requests during test execution
 */
export async function captureNetworkActivity(
  page: Page,
  urlPattern: RegExp | string
): Promise<any[]> {
  const requests: any[] = [];
  
  page.on('requestfinished', (request) => {
    const url = request.url();
    const patternMatch = typeof urlPattern === 'string' ? url.includes(urlPattern) : urlPattern.test(url);
    
    if (patternMatch) {
      requests.push({
        method: request.method(),
        url: request.url(),
        status: request.response()?.status(),
        headers: request.headers(),
      });
    }
  });
  
  return requests;
}

/**
 * Set test data discovery mode
 * Discovers form field requirements and stores them
 */
export async function discoverFormRequirements(
  page: Page,
  formSelector: string
): Promise<Record<string, any>> {
  const fields: Record<string, any> = {};
  const inputs = page.locator(`${formSelector} input, ${formSelector} select, ${formSelector} textarea`);
  const count = await inputs.count();
  
  for (let i = 0; i < count; i++) {
    const input = inputs.nth(i);
    const name = await input.getAttribute('name') || `field_${i}`;
    const label = await page.locator(`label[for="${name}"]`).textContent();
    
    fields[name] = {
      type: await input.getAttribute('type') || 'text',
      required: await input.evaluate((el: any) => el.required),
      pattern: await input.getAttribute('pattern'),
      minlength: await input.getAttribute('minlength'),
      maxlength: await input.getAttribute('maxlength'),
      placeholder: await input.getAttribute('placeholder'),
      label: label?.trim(),
      dataTestId: await input.getAttribute('data-testid'),
    };
  }
  
  console.log(`✓ Discovered ${Object.keys(fields).length} form fields`);
  return fields;
}

export default {
  withRetry,
  findElementByMultipleSelectors,
  safeNavigate,
  waitForElement,
  safeClick,
  safeFill,
  takeScreenshot,
  getElementText,
  isElementVisible,
  extractFormFieldRequirements,
  submitForm,
  clearAllFormFields,
  getAllErrorMessages,
  verifyPageLoaded,
  getPageMetrics,
  captureNetworkActivity,
  discoverFormRequirements,
};
