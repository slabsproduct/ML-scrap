const { chromium } = require('playwright');
const path = require('path');
const Logger = require('./Logger');
const ProgressBar = require('./ProgressBar');
const RetryHandler = require('./RetryHandler');
const PageNavigator = require('./PageNavigator');
const ProductExtractor = require('./ProductExtractor');
const ImageDownloader = require('./ImageDownloader');
const ExcelGenerator = require('./ExcelGenerator');

/**
 * User agents rotativos para comportamiento humano
 */
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'
];

/**
 * MercadoLibreScraper - Main class that orchestrates all scraping operations
 */
class MercadoLibreScraper {
  constructor(options = {}) {
    this.options = {
      maxProducts: parseInt(process.env.MAX_PRODUCTS) || 50,
      maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
      timeout: parseInt(process.env.TIMEOUT) || 60000,
      viewportWidth: parseInt(process.env.VIEWPORT_WIDTH) || 1920,
      viewportHeight: parseInt(process.env.VIEWPORT_HEIGHT) || 1080,
      headless: process.env.HEADLESS !== 'false',
      ...options
    };

    this.logger = new Logger('MercadoLibreScraper');
    this.progressBar = new ProgressBar();
    this.retryHandler = new RetryHandler({ 
      maxRetries: this.options.maxRetries,
      logger: this.logger
    });
    
    this.browser = null;
    this.page = null;
    this.pageNavigator = null;
    this.productExtractor = null;
    this.imageDownloader = null;
    this.excelGenerator = null;
    
    this.products = [];
    this.imageBase64Array = [];
  }

  /**
   * Initialize browser and all components
   * @returns {Promise<void>}
   */
  async initialize() {
    this.logger.section('Inicializando Scraper');
    
    const userAgent = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
    this.logger.info(`User Agent seleccionado: ${userAgent.substring(0, 50)}...`);

    // Launch browser with human-like configuration
    this.browser = await chromium.launch({
      headless: this.options.headless ? 'new' : false,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--window-size=1920,1080'
      ]
    });

    const context = await this.browser.newContext({
      userAgent: userAgent,
      viewport: {
        width: this.options.viewportWidth,
        height: this.options.viewportHeight
      },
      locale: 'es-AR',
      timezoneId: 'America/Argentina/Buenos_Aires',
      permissions: ['geolocation'],
      geolocation: { latitude: -34.6037, longitude: -58.3816 }, // Buenos Aires
      extraHTTPHeaders: {
        'Accept-Language': 'es-AR,es;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'DNT': '1',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1'
      }
    });

    this.page = await context.newPage();

    // Inject scripts to avoid detection
    await this.page.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined
      });
    });

    // Initialize dependent classes
    this.pageNavigator = new PageNavigator(this.page, this.logger);
    this.productExtractor = new ProductExtractor(this.page, this.logger);
    this.imageDownloader = new ImageDownloader({ 
      imagesDir: path.join(process.cwd(), 'images'),
      logger: this.logger
    });
    this.excelGenerator = new ExcelGenerator({
      outputDir: path.join(process.cwd(), 'output'),
      logger: this.logger
    });

    this.logger.success('Browser y componentes inicializados correctamente');
  }

  /**
   * Human-like delay
   * @param {number} min - Min milliseconds
   * @param {number} max - Max milliseconds
   * @returns {Promise<void>}
   * @private
   */
  async _humanDelay(min = 100, max = 500) {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  /**
   * Validate Mercado Libre URL
   * @param {string} url - URL to validate
   * @returns {boolean} True if valid
   * @private
   */
  _isValidUrl(url) {
    try {
      const parsedUrl = new URL(url);
      return parsedUrl.hostname.includes('mercadolibre.com.ar');
    } catch {
      return false;
    }
  }

  /**
   * Main scrape method
   * @param {string} searchUrl - Mercado Libre search URL
   * @param {Function} progressCallback - Optional callback for progress updates
   * @returns {Promise<Object>} Scraping results
   */
  async scrape(searchUrl, progressCallback = null) {
    if (!this.browser) {
      await this.initialize();
    }

    if (!this._isValidUrl(searchUrl)) {
      throw new Error('URL inválida. Debe ser una URL de Mercado Libre Argentina (mercadolibre.com.ar)');
    }

    this.logger.section('Iniciando Scraping');
    this.logger.info(`URL: ${searchUrl}`);
    this.logger.info(`Máximo de productos: ${this.options.maxProducts}`);

    try {
      // Navegar a la URL de búsqueda
      await this.pageNavigator.goToUrl(searchUrl);
      
      // Scroll inicial
      await this.pageNavigator.smoothScroll(800);

      let currentPage = 1;
      let totalProductsExtracted = 0;

      // Barra de progreso principal
      this.progressBar.create('main', this.options.maxProducts, 'Scrapeando:');

      // Loop de paginación
      while (totalProductsExtracted < this.options.maxProducts) {
        this.logger.info(`\n=== Página ${currentPage} ===`);

        // Extraer productos de la página actual
        const remainingProducts = this.options.maxProducts - totalProductsExtracted;
        const productsOnPage = await this.productExtractor.extractAll(remainingProducts, currentPage);

        if (productsOnPage.length === 0) {
          this.logger.warning('No se encontraron productos en esta página');
          break;
        }

        // Agregar productos a la lista principal
        this.products.push(...productsOnPage);
        totalProductsExtracted += productsOnPage.length;

        // Actualizar barra de progreso
        this.progressBar.update('main', totalProductsExtracted);

        // Verificar si alcanzamos el máximo
        if (totalProductsExtracted >= this.options.maxProducts) {
          this.logger.info(`Alcanzado el máximo de ${this.options.maxProducts} productos`);
          break;
        }

        // Verificar si hay más páginas
        const hasNextPage = await this.pageNavigator.hasNextPage();
        if (!hasNextPage) {
          this.logger.info('No hay más páginas disponibles');
          break;
        }

        // Navegar a la siguiente página
        const navigatedSuccessfully = await this.pageNavigator.clickNextPage();
        if (!navigatedSuccessfully) {
          this.logger.warning('No se pudo navegar a la siguiente página');
          break;
        }

        currentPage++;

        // Delay entre páginas (comportamiento humano)
        await this._humanDelay(1000, 2000);
      }

      this.progressBar.stop('main');
      this.logger.success(`Total de productos extraídos: ${this.products.length}`);

      // Descargar imágenes
      await this._downloadImages(progressCallback);

      // Generar Excel
      const excelPath = await this._generateExcel(progressCallback);

      return {
        success: true,
        productsCount: this.products.length,
        pagesScraped: currentPage,
        excelPath,
        products: this.products
      };

    } catch (error) {
      this.logger.error(`Error durante el scraping: ${error.message}`);
      throw error;
    }
  }

  /**
   * Download images for all products
   * @param {Function} progressCallback - Optional callback for progress
   * @private
   */
  async _downloadImages(progressCallback = null) {
    if (this.products.length === 0) {
      return;
    }

    this.logger.section('Descargando Imágenes');

    const imagesToDownload = this.products
      .filter(p => p.imagen && p.imagen.trim() !== '')
      .map((p, index) => ({
        url: p.imagen,
        index: p.posicion
      }));

    if (imagesToDownload.length === 0) {
      this.logger.warning('No hay imágenes para descargar');
      return;
    }

    // Descargar imágenes con progreso
    let completedDownloads = 0;
    
    for (const image of imagesToDownload) {
      const result = await this.imageDownloader.download(image.url, image.index);
      
      if (result) {
        // Obtener base64 para incrustar en Excel
        const base64 = await this.imageDownloader.getUrlAsBase64(image.url);
        this.imageBase64Array.push(base64);
      } else {
        this.imageBase64Array.push(null);
      }
      
      completedDownloads++;
      
      if (progressCallback) {
        progressCallback({
          type: 'image',
          current: completedDownloads,
          total: imagesToDownload.length
        });
      }
    }

    this.logger.success(`${this.imageBase64Array.filter(b => b !== null).length}/${imagesToDownload.length} imágenes procesadas`);
  }

  /**
   * Generate Excel file
   * @param {Function} progressCallback - Optional callback for progress
   * @returns {Promise<string>} Path to generated Excel file
   * @private
   */
  async _generateExcel(progressCallback = null) {
    if (this.products.length === 0) {
      throw new Error('No hay productos para generar el Excel');
    }

    this.logger.section('Generando Excel');

    if (progressCallback) {
      progressCallback({
        type: 'excel',
        status: 'Creando workbook...'
      });
    }

    const excelPath = await this.excelGenerator.generateFromProducts(
      this.products,
      this.imageBase64Array,
      'productos_mercadolibre'
    );

    if (progressCallback) {
      progressCallback({
        type: 'excel',
        status: 'Completado!'
      });
    }

    return excelPath;
  }

  /**
   * Close browser and cleanup
   * @returns {Promise<void>}
   */
  async close() {
    this.progressBar.stopAll();
    
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
      this.logger.info('Browser cerrado');
    }
  }

  /**
   * Get products array
   * @returns {Array<Object>} Products data
   */
  getProducts() {
    return this.products;
  }

  /**
   * Reset scraper state for new scrape
   */
  reset() {
    this.products = [];
    this.imageBase64Array = [];
    this.logger.info('Estado del scraper reseteado');
  }
}

module.exports = MercadoLibreScraper;
