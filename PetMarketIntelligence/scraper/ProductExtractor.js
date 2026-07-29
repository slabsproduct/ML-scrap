const Logger = require('./Logger');

/**
 * ProductExtractor class for extracting product data using Playwright Locators
 */
class ProductExtractor {
  constructor(page, logger = null) {
    this.page = page;
    this.logger = logger || new Logger('ProductExtractor');
    
    // Locators resistentes a cambios del HTML
    this.locators = {
      productCard: 'article.ui-search-result',
      title: 'h2.ui-search-item__title',
      priceTag: '.price-tag',
      priceFraction: '.andes-money-amount--fraction',
      priceInteger: '.andes-money-amount--integer',
      priceDecimals: '.andes-money-amount--decimals',
      productLink: 'a.ui-search-link',
      productImage: 'img.ui-search-result__image',
      brand: 'div.ui-search-item__brand',
      shippingInfo: 'span.ui-search-item__shipping, span.ui-search-item__shipping-free',
      fullBadge: 'span.ui-search-item__shipping-free, .ui-search-item__shipping--full',
      condition: '.ui-search-item__condition',
      installment: '.ui-search-item__installments'
    };
  }

  /**
   * Wait for products to be visible on the page
   * @param {number} timeout - Timeout in milliseconds
   * @returns {Promise<boolean>} True if products are found
   */
  async waitForProducts(timeout = 10000) {
    try {
      const locator = this.page.locator(this.locators.productCard).first();
      await locator.waitFor({ state: 'visible', timeout });
      return true;
    } catch (error) {
      this.logger.debug(`No se encontraron productos después de ${timeout}ms`);
      return false;
    }
  }

  /**
   * Get count of products on current page
   * @returns {Promise<number>} Number of products
   */
  async getProductCount() {
    const products = this.page.locator(this.locators.productCard);
    return await products.count();
  }

  /**
   * Extract data from a single product element
   * @param {number} index - Zero-based index of the product
   * @param {number} position - Position in search results (1-based)
   * @param {number} pageNumber - Current page number
   * @returns {Promise<Object|null>} Product data or null if extraction fails
   */
  async extractSingle(index, position, pageNumber) {
    try {
      const productLocator = this.page.locator(this.locators.productCard).nth(index);
      
      // Verificar si el elemento existe
      const isVisible = await productLocator.isVisible().catch(() => false);
      if (!isVisible) {
        return null;
      }

      // Extraer título
      const title = await productLocator.locator(this.locators.title).textContent().catch(() => '');
      
      // Extraer precio completo
      let price = '';
      const priceInteger = await productLocator.locator(this.locators.priceInteger).textContent().catch(() => '');
      const priceFraction = await productLocator.locator(this.locators.priceFraction).textContent().catch(() => '');
      const priceDecimals = await productLocator.locator(this.locators.priceDecimals).textContent().catch(() => '');
      
      if (priceInteger) {
        price = `$${priceInteger.trim()}${priceFraction ? '.' + priceFraction.trim() : ''}${priceDecimals ? ',' + priceDecimals.trim() : ''}`;
      } else {
        // Intentar con price-tag alternativo
        const altPrice = await productLocator.locator(this.locators.priceTag).textContent().catch(() => '');
        price = altPrice.trim() || 'N/A';
      }

      // Extraer URL del producto
      const linkHref = await productLocator.locator(this.locators.productLink).getAttribute('href').catch(() => '');
      const url = linkHref || '';

      // Extraer URL de imagen
      const imageSrc = await productLocator.locator(this.locators.productImage).getAttribute('src').catch(() => '');
      const imageUrl = imageSrc || '';

      // Extraer marca
      let brand = await productLocator.locator(this.locators.brand).textContent().catch(() => '');
      brand = brand ? brand.trim() : 'N/A';

      // Detectar envío gratis
      const shippingText = await productLocator.locator(this.locators.shippingInfo).textContent().catch(() => '');
      const freeShipping = shippingText.toLowerCase().includes('gratis') || 
                          shippingText.toLowerCase().includes('free') ||
                          false;

      // Detectar FULL
      const fullText = await productLocator.locator(this.locators.fullBadge).textContent().catch(() => '');
      const isFull = fullText.toLowerCase().includes('full') || 
                    shippingText.toLowerCase().includes('full') ||
                    false;

      // Extraer condición (nuevo/usado)
      const condition = await productLocator.locator(this.locators.condition).textContent().catch(() => '');

      // Extraer cuotas
      const installment = await productLocator.locator(this.locators.installment).textContent().catch(() => '');

      return {
        nombre: title.trim() || 'Sin título',
        precio: price,
        url: url.startsWith('http') ? url : `https://articulo.mercadolibre.com.ar${url}`,
        imagen: imageUrl,
        marca: brand,
        envioGratis: freeShipping ? 'Sí' : 'No',
        full: isFull ? 'Sí' : 'No',
        posicion: position,
        pagina: pageNumber,
        condicion: condition?.trim() || 'N/A',
        cuotas: installment?.trim() || ''
      };
    } catch (error) {
      this.logger.error(`Error extrayendo producto en índice ${index}: ${error.message}`);
      return null;
    }
  }

  /**
   * Extract all products from current page
   * @param {number} maxProducts - Maximum number of products to extract
   * @param {number} pageNumber - Current page number
   * @returns {Promise<Array<Object>>} Array of product data
   */
  async extractAll(maxProducts = 50, pageNumber = 1) {
    const products = [];
    let extractedCount = 0;
    let position = (pageNumber - 1) * maxProducts + 1;

    // Esperar a que los productos estén visibles
    const hasProducts = await this.waitForProducts();
    if (!hasProducts) {
      this.logger.warning('No se encontraron productos en la página actual');
      return products;
    }

    const productCount = await this.getProductCount();
    this.logger.info(`Encontrados ${productCount} productos en página ${pageNumber}`);

    // Extraer cada producto usando locators
    for (let i = 0; i < productCount && extractedCount < maxProducts; i++) {
      const productData = await this.extractSingle(i, position, pageNumber);
      
      if (productData) {
        products.push(productData);
        extractedCount++;
        position++;
      }
    }

    this.logger.success(`Extraídos ${extractedCount} productos de la página ${pageNumber}`);
    return products;
  }
}

module.exports = ProductExtractor;
