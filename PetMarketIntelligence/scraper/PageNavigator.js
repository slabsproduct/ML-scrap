const Logger = require('./Logger');

/**
 * PageNavigator class for handling navigation between pages
 */
class PageNavigator {
  constructor(page, logger = null) {
    this.page = page;
    this.logger = logger || new Logger('PageNavigator');
    
    // Locators para navegación
    this.locators = {
      nextPage: 'a.andes-pagination__button--next, button.ui-search-pagination__button--next, a[class*="pagination-next"]',
      currentPage: '.andes-pagination__input--current, .ui-search-pagination__item--selected',
      paginationContainer: '.andes-pagination, .ui-search-pagination'
    };
  }

  /**
   * Navigate to a specific URL
   * @param {string} url - URL to navigate to
   * @param {Object} options - Navigation options
   * @returns {Promise<void>}
   */
  async goToUrl(url, options = {}) {
    const waitUntil = options.waitUntil || 'networkidle';
    const timeout = options.timeout || 60000;
    
    this.logger.info(`Navegando a: ${url}`);
    
    await this.page.goto(url, {
      waitUntil,
      timeout
    });
    
    // Esperar un poco para que la página cargue completamente
    await this._humanDelay();
  }

  /**
   * Scroll down the page smoothly (human-like behavior)
   * @param {number} scrollHeight - Height to scroll in pixels
   * @returns {Promise<void>}
   */
  async smoothScroll(scrollHeight = 1000) {
    await this.page.evaluate(async (height) => {
      return new Promise(resolve => {
        let currentScroll = 0;
        const step = 50;
        const interval = setInterval(() => {
          currentScroll += step;
          window.scrollTo(0, currentScroll);
          if (currentScroll >= height) {
            clearInterval(interval);
            resolve();
          }
        }, 20);
      });
    }, scrollHeight);
    
    await this._humanDelay();
  }

  /**
   * Check if there is a next page available
   * @returns {Promise<boolean>} True if next page exists
   */
  async hasNextPage() {
    try {
      const nextButton = this.page.locator(this.locators.nextPage).first();
      const isVisible = await nextButton.isVisible().catch(() => false);
      
      // También verificar si el botón está deshabilitado
      const isDisabled = await nextButton.getAttribute('disabled').catch(() => null);
      
      return isVisible && isDisabled === null;
    } catch (error) {
      this.logger.debug(`Error verificando siguiente página: ${error.message}`);
      return false;
    }
  }

  /**
   * Click on the next page button
   * @returns {Promise<boolean>} True if navigation was successful
   */
  async clickNextPage() {
    try {
      const nextButton = this.page.locator(this.locators.nextPage).first();
      
      const isVisible = await nextButton.isVisible();
      if (!isVisible) {
        this.logger.warning('Botón de siguiente página no visible');
        return false;
      }
      
      // Hacer scroll hasta el botón
      await nextButton.scrollIntoViewIfNeeded();
      await this._humanDelay(300, 500);
      
      // Click usando locator
      await nextButton.click();
      
      // Esperar a que la nueva página cargue
      await this.page.waitForLoadState('networkidle');
      await this._humanDelay(500, 1000);
      
      // Scroll suave después de cargar
      await this.smoothScroll(500);
      
      this.logger.info('Navegado a la siguiente página');
      return true;
    } catch (error) {
      this.logger.error(`Error navegando a siguiente página: ${error.message}`);
      return false;
    }
  }

  /**
   * Get current page number from pagination
   * @returns {Promise<number>} Current page number
   */
  async getCurrentPageNumber() {
    try {
      // Intentar obtener del input de página actual
      const currentPageInput = this.page.locator('.andes-pagination__input--current');
      const count = await currentPageInput.count();
      
      if (count > 0) {
        const value = await currentPageInput.first().getAttribute('value');
        return parseInt(value, 10) || 1;
      }
      
      // Intentar obtener del elemento seleccionado
      const selectedPage = this.page.locator('.andes-pagination__item--selected, .ui-search-pagination__item--selected');
      const selectedCount = await selectedPage.count();
      
      if (selectedCount > 0) {
        const text = await selectedPage.first().textContent();
        return parseInt(text.trim(), 10) || 1;
      }
      
      return 1;
    } catch (error) {
      this.logger.debug(`Error obteniendo número de página: ${error.message}`);
      return 1;
    }
  }

  /**
   * Human-like delay between actions
   * @param {number} min - Minimum delay in ms
   * @param {number} max - Maximum delay in ms
   * @returns {Promise<void>}
   */
  async _humanDelay(min = 100, max = 500) {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  /**
   * Wait for products to load after page change
   * @param {number} timeout - Timeout in milliseconds
   * @returns {Promise<boolean>} True if products loaded
   */
  async waitForProducts(timeout = 10000) {
    try {
      const productLocator = this.page.locator('article.ui-search-result').first();
      await productLocator.waitFor({ state: 'visible', timeout });
      return true;
    } catch (error) {
      this.logger.warning('Timeout esperando productos en la página');
      return false;
    }
  }
}

module.exports = PageNavigator;
