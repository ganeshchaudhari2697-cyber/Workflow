/**
 * Login Page Object Model
 * Encapsulates all login page interactions and selectors
 * Implements multi-selector approach for robust automation
 */

import { Page, Locator } from '@playwright/test';
import {
  withRetry,
  findElementByMultipleSelectors,
  safeClick,
  safeFill,
  getElementText,
  getAllErrorMessages,
  discoverFormRequirements,
  submitForm,
  isElementVisible,
  extractFormFieldRequirements,
} from '../utilities/browser-utils';

export class LoginPage {
  readonly page: Page;
  
  // Email/Username field selectors (primary → fallback)
  readonly emailSelectors = [
    'input[name="email"]',
    'input[type="email"]',
    'input[data-testid="login-email"]',
    'input[placeholder*="email"]',
    'input[placeholder*="Email"]',
    '#email',
    '[name="username"]',
    'input[type="text"][name*="email"]',
  ];

  // Password field selectors (primary → fallback)
  readonly passwordSelectors = [
    'input[name="password"]',
    'input[type="password"]',
    'input[data-testid="login-password"]',
    'input[placeholder*="password"]',
    'input[placeholder*="Password"]',
    '#password',
  ];

  // Login button selectors (primary → fallback)
  readonly loginButtonSelectors = [
    'button[type="submit"]',
    'button:text("Login")',
    'button:text("Sign In")',
    'button[data-testid="login-button"]',
    'button[name="login"]',
    'input[type="submit"]',
    'a.login-button',
  ];

  // Other page elements
  readonly rememberMeCheckboxSelectors = [
    'input[type="checkbox"][name="remember"]',
    'input[type="checkbox"][name="rememberMe"]',
    'label:has-text("Remember me") input[type="checkbox"]',
  ];

  readonly forgotPasswordLinkSelectors = [
    'a:text("Forgot password")',
    'a:text("Forgot Password")',
    'a[href*="forgot"]',
    'a[data-testid="forgot-password"]',
  ];

  readonly errorMessageSelectors = [
    '.error-message',
    '.alert.alert-danger',
    '[role="alert"]',
    '.form-error',
    'span.error',
  ];

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navigate to login page
   */
  async navigateToLoginPage(): Promise<void> {
    await withRetry(
      () => this.page.goto('https://stepupandlearn.in/ecom/', { waitUntil: 'networkidle' }),
      3,
      'Navigate to ecommerce homepage'
    );

    // Find and click login entry point
    const loginLinks = [
      'a:text("Login")',
      'a:text("Sign In")',
      'a[href*="login"]',
      'button:text("Login")',
      'a[data-testid="login-link"]',
    ];

    const loginLink = await findElementByMultipleSelectors(this.page, loginLinks);
    await loginLink.click();
    
    // Wait for login form to be visible
    await this.page.waitForLoadState('networkidle');
    await this.page.locator(this.emailSelectors[0]).waitFor({ state: 'visible', timeout: 10000 });
  }

  /**
   * Get email input field
   */
  async getEmailField(): Promise<Locator> {
    return await findElementByMultipleSelectors(this.page, this.emailSelectors);
  }

  /**
   * Get password input field
   */
  async getPasswordField(): Promise<Locator> {
    return await findElementByMultipleSelectors(this.page, this.passwordSelectors);
  }

  /**
   * Get login button
   */
  async getLoginButton(): Promise<Locator> {
    return await findElementByMultipleSelectors(this.page, this.loginButtonSelectors);
  }

  /**
   * Enter email/username
   */
  async enterEmail(email: string): Promise<void> {
    await safeFill(this.page, this.emailSelectors[0], email, this.emailSelectors.slice(1));
  }

  /**
   * Enter password
   */
  async enterPassword(password: string): Promise<void> {
    await safeFill(this.page, this.passwordSelectors[0], password, this.passwordSelectors.slice(1));
  }

  /**
   * Click login button
   */
  async clickLogin(): Promise<void> {
    await safeClick(this.page, this.loginButtonSelectors[0], this.loginButtonSelectors.slice(1));
  }

  /**
   * Complete login flow
   */
  async login(email: string, password: string): Promise<void> {
    await withRetry(
      async () => {
        await this.enterEmail(email);
        await this.enterPassword(password);
        await this.clickLogin();
        // Wait for navigation or success indication
        await this.page.waitForLoadState('networkidle');
      },
      3,
      `Login with email: ${email}`
    );
  }

  /**
   * Check if login was successful
   */
  async isLoginSuccessful(): Promise<boolean> {
    try {
      // Check for common success indicators
      const successSelectors = [
        // User is redirected to dashboard
        'text=Dashboard',
        'text=Home',
        // User greeting appears
        'text=/Welcome|Hi,/i',
        // Logout button appears
        'button:text("Logout")',
        'a:text("Logout")',
      ];

      for (const selector of successSelectors) {
        if (await isElementVisible(this.page, selector, 5000)) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Get error messages
   */
  async getErrorMessages(): Promise<string[]> {
    return await getAllErrorMessages(this.page, this.errorMessageSelectors);
  }

  /**
   * Check if error message contains specific text
   */
  async hasErrorMessage(errorText: string): Promise<boolean> {
    const errors = await this.getErrorMessages();
    return errors.some(error => error.toLowerCase().includes(errorText.toLowerCase()));
  }

  /**
   * Click remember me checkbox
   */
  async clickRememberMe(): Promise<void> {
    await safeClick(this.page, this.rememberMeCheckboxSelectors[0], this.rememberMeCheckboxSelectors.slice(1));
  }

  /**
   * Is remember me checked?
   */
  async isRememberMeChecked(): Promise<boolean> {
    const checkbox = await findElementByMultipleSelectors(this.page, this.rememberMeCheckboxSelectors);
    return await checkbox.isChecked();
  }

  /**
   * Click forgot password link
   */
  async clickForgotPassword(): Promise<void> {
    await safeClick(this.page, this.forgotPasswordLinkSelectors[0], this.forgotPasswordLinkSelectors.slice(1));
  }

  /**
   * Get email field requirements (pattern, minlength, etc.)
   */
  async getEmailFieldRequirements(): Promise<any> {
    const emailField = await this.getEmailField();
    const selector = this.emailSelectors[0];
    return await extractFormFieldRequirements(this.page, selector);
  }

  /**
   * Get password field requirements
   */
  async getPasswordFieldRequirements(): Promise<any> {
    const passwordField = await this.getPasswordField();
    const selector = this.passwordSelectors[0];
    return await extractFormFieldRequirements(this.page, selector);
  }

  /**
   * Discover all form field requirements on login page
   */
  async discoverLoginFormRequirements(): Promise<Record<string, any>> {
    return await discoverFormRequirements(this.page, 'form');
  }

  /**
   * Attempt multiple logins rapidly (for rate limiting tests)
   */
  async attemptMultipleLogins(credentials: Array<{email: string, password: string}>, delayMs: number = 1000): Promise<any[]> {
    const results = [];
    
    for (let i = 0; i < credentials.length; i++) {
      try {
        console.log(`Attempt ${i + 1} of ${credentials.length}`);
        await this.login(credentials[i].email, credentials[i].password);
        
        const errorMessages = await this.getErrorMessages();
        results.push({
          attempt: i + 1,
          success: await this.isLoginSuccessful(),
          errors: errorMessages,
        });

        // Navigate back to login page for next attempt
        if (i < credentials.length - 1) {
          await this.page.goBack();
          await this.page.waitForLoadState('networkidle');
          await new Promise(r => setTimeout(r, delayMs));
        }
      } catch (error: any) {
        results.push({
          attempt: i + 1,
          success: false,
          error: error.message,
        });
      }
    }

    return results;
  }

  /**
   * Test field validation
   */
  async testFieldValidation(email: string, password: string): Promise<any> {
    await this.enterEmail(email);
    await this.enterPassword(password);
    
    // Wait for validation feedback
    await this.page.waitForTimeout(500);
    
    return {
      emailValue: await (await this.getEmailField()).inputValue(),
      passwordValue: await (await this.getPasswordField()).inputValue(),
      errors: await this.getErrorMessages(),
    };
  }

  /**
   * Test keyboard navigation
   */
  async testKeyboardNavigation(): Promise<void> {
    const emailField = await this.getEmailField();
    const passwordField = await this.getPasswordField();
    const loginButton = await this.getLoginButton();

    // Focus email field
    await emailField.focus();
    let focusedElement = await this.page.evaluate(() => document.activeElement?.getAttribute('name'));
    console.log(`Focused: ${focusedElement}`);

    // Tab to password
    await this.page.keyboard.press('Tab');
    focusedElement = await this.page.evaluate(() => document.activeElement?.getAttribute('name'));
    console.log(`Focused after Tab: ${focusedElement}`);

    // Tab to login button
    await this.page.keyboard.press('Tab');
    focusedElement = await this.page.evaluate(() => document.activeElement?.tagName);
    console.log(`Focused after Tab: ${focusedElement}`);
  }

  /**
   * Verify page accessibility (WCAG 2.1)
   */
  async verifyAccessibility(): Promise<{compliant: boolean, issues: string[]}> {
    const issues: string[] = [];

    // Check for proper labels
    const emailField = await this.getEmailField();
    const emailId = await emailField.getAttribute('id');
    if (!emailId) {
      issues.push('Email field missing ID for proper label association');
    } else {
      const hasLabel = await this.page.locator(`label[for="${emailId}"]`).count() > 0;
      if (!hasLabel) {
        issues.push(`Email field has ID but no associated label (for="${emailId}")`);
      }
    }

    // Check for password field label
    const passwordField = await this.getPasswordField();
    const passwordId = await passwordField.getAttribute('id');
    if (!passwordId) {
      issues.push('Password field missing ID for proper label association');
    }

    // Check ARIA attributes
    const ariaLabel = await emailField.getAttribute('aria-label');
    if (!ariaLabel && !emailId) {
      issues.push('Email field missing aria-label or id');
    }

    // Check for sufficient color contrast (this would need actual ratio calculation)
    console.log('✓ Basic accessibility checks completed');

    return {
      compliant: issues.length === 0,
      issues,
    };
  }

  /**
   * Get page title
   */
  async getPageTitle(): Promise<string> {
    return await this.page.title();
  }

  /**
   * Take screenshot of login page
   */
  async takeScreenshot(filename: string): Promise<void> {
    await this.page.screenshot({ path: `screenshots/${filename}.png`, fullPage: true });
  }
}

export default LoginPage;
