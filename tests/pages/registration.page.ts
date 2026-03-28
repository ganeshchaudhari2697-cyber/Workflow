/**
 * Registration Page Object Model
 * Encapsulates all registration page interactions and selectors
 * Implements multi-selector approach for robust automation
 */

import { Page, Locator } from '@playwright/test';
import {
  withRetry,
  findElementByMultipleSelectors,
  safeClick,
  safeFill,
  getAllErrorMessages,
  discoverFormRequirements,
  extractFormFieldRequirements,
} from '../utilities/browser-utils';

export class RegistrationPage {
  readonly page: Page;

  // Form field selectors
  readonly firstNameSelectors = [
    'input[name="firstName"]',
    'input[name="first_name"]',
    'input[data-testid="first-name"]',
    'input[placeholder*="First Name"]',
    '#firstName',
  ];

  readonly lastNameSelectors = [
    'input[name="lastName"]',
    'input[name="last_name"]',
    'input[data-testid="last-name"]',
    'input[placeholder*="Last Name"]',
    '#lastName',
  ];

  readonly emailSelectors = [
    'input[name="email"]',
    'input[type="email"]',
    'input[data-testid="register-email"]',
    'input[placeholder*="email"]',
    '#email',
  ];

  readonly passwordSelectors = [
    'input[name="password"]',
    'input[type="password"]',
    'input[data-testid="password"]',
    '#password',
  ];

  readonly confirmPasswordSelectors = [
    'input[name="confirmPassword"]',
    'input[name="confirm_password"]',
    'input[data-testid="confirm-password"]',
    'input[placeholder*="Confirm"]',
    '#confirmPassword',
  ];

  readonly termsCheckboxSelectors = [
    'input[type="checkbox"][name="terms"]',
    'input[type="checkbox"][name="termsAndConditions"]',
    'input[type="checkbox"][name="agreeTerms"]',
    'label:has-text("Terms") input[type="checkbox"]',
  ];

  readonly registerButtonSelectors = [
    'button[type="submit"]',
    'button:text("Register")',
    'button:text("Sign Up")',
    'button:text("Create Account")',
    'button[data-testid="register-button"]',
  ];

  readonly errorMessageSelectors = [
    '.error-message',
    '.alert.alert-danger',
    '[role="alert"]',
    '.form-error',
  ];

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navigate to registration page
   */
  async navigateToRegistrationPage(): Promise<void> {
    await withRetry(
      () => this.page.goto('https://stepupandlearn.in/ecom/', { waitUntil: 'networkidle' }),
      3,
      'Navigate to homepage'
    );

    // Find and click registration entry point
    const registerLinks = [
      'a:text("Register")',
      'a:text("Sign Up")',
      'a[href*="register"]',
      'button:text("Register")',
      'a[data-testid="register-link"]',
    ];

    const registerLink = await findElementByMultipleSelectors(this.page, registerLinks);
    await registerLink.click();

    // Wait for registration form to load
    await this.page.waitForLoadState('networkidle');
    await this.page.locator(this.firstNameSelectors[0]).waitFor({ state: 'visible', timeout: 10000 });
  }

  /**
   * Enter first name
   */
  async enterFirstName(firstName: string): Promise<void> {
    await safeFill(this.page, this.firstNameSelectors[0], firstName, this.firstNameSelectors.slice(1));
  }

  /**
   * Enter last name
   */
  async enterLastName(lastName: string): Promise<void> {
    await safeFill(this.page, this.lastNameSelectors[0], lastName, this.lastNameSelectors.slice(1));
  }

  /**
   * Enter email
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
   * Confirm password
   */
  async confirmPassword(password: string): Promise<void> {
    await safeFill(this.page, this.confirmPasswordSelectors[0], password, this.confirmPasswordSelectors.slice(1));
  }

  /**
   * Accept terms and conditions
   */
  async acceptTerms(): Promise<void> {
    const termsCheckbox = await findElementByMultipleSelectors(this.page, this.termsCheckboxSelectors);
    const isChecked = await termsCheckbox.isChecked();
    
    if (!isChecked) {
      await termsCheckbox.click();
    }
  }

  /**
   * Click register button
   */
  async clickRegister(): Promise<void> {
    await safeClick(this.page, this.registerButtonSelectors[0], this.registerButtonSelectors.slice(1));
  }

  /**
   * Complete full registration
   */
  async register(userData: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }): Promise<void> {
    await withRetry(
      async () => {
        await this.enterFirstName(userData.firstName);
        await this.enterLastName(userData.lastName);
        await this.enterEmail(userData.email);
        await this.enterPassword(userData.password);
        await this.confirmPassword(userData.password);
        await this.acceptTerms();
        await this.clickRegister();
        await this.page.waitForLoadState('networkidle');
      },
      3,
      `Register with email: ${userData.email}`
    );
  }

  /**
   * Check if registration was successful
   */
  async isRegistrationSuccessful(): Promise<boolean> {
    try {
      const successSelectors = [
        'text=Registration successful',
        'text=Account created',
        'text=Welcome',
        'button:text("Logout")',
        'text=Confirm your email',
      ];

      for (const selector of successSelectors) {
        if (await this.page.locator(selector).count() > 0) {
          await this.page.locator(selector).first().waitFor({ state: 'attached', timeout: 5000 });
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
   * Check if specific error exists
   */
  async hasError(errorText: string): Promise<boolean> {
    const errors = await this.getErrorMessages();
    return errors.some(error => error.toLowerCase().includes(errorText.toLowerCase()));
  }

  /**
   * Test password mismatch
   */
  async testPasswordMismatch(password: string, confirmPassword: string): Promise<boolean> {
    await this.enterPassword(password);
    await this.confirmPassword(confirmPassword);

    // Trigger validation
    await this.page.keyboard.press('Tab');
    await this.page.waitForTimeout(500);

    const errors = await this.getErrorMessages();
    return errors.some(e => e.toLowerCase().includes('password') && e.toLowerCase().includes('match'));
  }

  /**
   * Discover all registration form requirements
   */
  async discoverFormRequirements(): Promise<Record<string, any>> {
    return await discoverFormRequirements(this.page, 'form');
  }

  /**
   * Get field requirements for email
   */
  async getEmailFieldRequirements(): Promise<any> {
    return await extractFormFieldRequirements(this.page, this.emailSelectors[0]);
  }

  /**
   * Get field requirements for password
   */
  async getPasswordFieldRequirements(): Promise<any> {
    return await extractFormFieldRequirements(this.page, this.passwordSelectors[0]);
  }

  /**
   * Test password strength indicator
   */
  async getPasswordStrengthIndicator(): Promise<string | null> {
    try {
      const strengthSelectors = [
        '.password-strength',
        '.strength-indicator',
        '[class*="strength"]',
        '.password-strength-meter',
      ];

      for (const selector of strengthSelectors) {
        const element = this.page.locator(selector);
        if (await element.count() > 0) {
          return await element.first().textContent();
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Verify form accessibility
   */
  async verifyAccessibility(): Promise<{compliant: boolean; issues: string[]}> {
    const issues: string[] = [];

    // Check form labels
    const labelCount = await this.page.locator('form label').count();
    const inputs = await this.page.locator('form input').count();

    if (labelCount < inputs) {
      issues.push(`Form has ${inputs} inputs but only ${labelCount} labels`);
    }

    // Check for required field indicators
    const requiredCount = await this.page.locator('span.required, span[aria-label*="required"]').count();
    console.log(`✓ Found ${requiredCount} required field indicators`);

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
   * Take screenshot
   */
  async takeScreenshot(filename: string): Promise<void> {
    await this.page.screenshot({ path: `screenshots/${filename}.png`, fullPage: true });
  }

  /**
   * Clear all form fields
   */
  async clearAllFields(): Promise<void> {
    const inputs = await this.page.locator('form input').all();
    
    for (const input of inputs) {
      const type = await input.getAttribute('type');
      if (type !== 'checkbox' && type !== 'radio' && type !== 'submit') {
        await input.clear();
      }
    }
    
    console.log(`✓ Cleared all form fields`);
  }
}

export default RegistrationPage;
