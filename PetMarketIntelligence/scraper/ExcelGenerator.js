const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs-extra');
const Logger = require('./Logger');

/**
 * ExcelGenerator class for creating professional Excel files with ExcelJS
 */
class ExcelGenerator {
  constructor(options = {}) {
    this.outputDir = options.outputDir || path.join(process.cwd(), 'output');
    this.logger = options.logger || new Logger('ExcelGenerator');
    this.workbook = null;
    this.worksheet = null;
    
    // Asegurar que el directorio existe
    this._ensureDirectory();
  }

  /**
   * Ensure output directory exists
   * @private
   */
  _ensureDirectory() {
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
      this.logger.info(`Directorio de output creado: ${this.outputDir}`);
    }
  }

  /**
   * Create new workbook and worksheet
   * @param {string} title - Title of the worksheet
   * @returns {Promise<void>}
   */
  async create(title = 'Productos Mercado Libre') {
    this.workbook = new ExcelJS.Workbook();
    this.workbook.creator = 'PetMarketIntelligence';
    this.workbook.created = new Date();
    
    this.worksheet = this.workbook.addWorksheet(title, {
      properties: {
        tabColor: { argb: 'FF1976D2' }
      },
      views: [
        { state: 'frozen', ySplit: 1 }
      ]
    });

    // Configurar columnas
    this._setupColumns();
    
    // Configurar header
    this._setupHeader();
    
    this.logger.info('Workbook creado exitosamente');
  }

  /**
   * Setup worksheet columns
   * @private
   */
  _setupColumns() {
    const columns = [
      { header: 'Posición', key: 'posicion', width: 10 },
      { header: 'Página', key: 'pagina', width: 10 },
      { header: 'Nombre', key: 'nombre', width: 50 },
      { header: 'Precio', key: 'precio', width: 15 },
      { header: 'Marca', key: 'marca', width: 20 },
      { header: 'Envío Gratis', key: 'envioGratis', width: 15 },
      { header: 'FULL', key: 'full', width: 10 },
      { header: 'Condición', key: 'condicion', width: 15 },
      { header: 'Cuotas', key: 'cuotas', width: 20 },
      { header: 'URL', key: 'url', width: 40 },
      { header: 'Imagen', key: 'imagen', width: 15 }
    ];

    this.worksheet.columns = columns;

    // Ajustar anchos automáticamente después
    this.worksheet.columns.forEach(column => {
      column.width = Math.min(column.width || 15, 60);
    });
  }

  /**
   * Setup header styling
   * @private
   */
  _setupHeader() {
    const headerRow = this.worksheet.getRow(1);
    
    // Estilo del header
    headerRow.eachCell(cell => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1976D2' } // Azul Mercado Libre
      };
      
      cell.font = {
        color: { argb: 'FFFFFFFF' }, // Blanco
        bold: true,
        size: 12
      };
      
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center',
        wrapText: true
      };
      
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF0D47A1' } },
        left: { style: 'thin', color: { argb: 'FF0D47A1' } },
        bottom: { style: 'thin', color: { argb: 'FF0D47A1' } },
        right: { style: 'thin', color: { argb: 'FF0D47A1' } }
      };
    });

    // Congelar primera fila
    this.worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  }

  /**
   * Add products to worksheet
   * @param {Array<Object>} products - Array of product data
   * @returns {Promise<void>}
   */
  async addProducts(products) {
    if (!this.worksheet) {
      throw new Error('Debe llamar a create() primero');
    }

    let rowIndex = 2; // Empezar después del header

    for (const product of products) {
      const row = this.worksheet.getRow(rowIndex);
      
      // Datos básicos
      row.values = {
        posicion: product.posicion,
        pagina: product.pagina,
        nombre: product.nombre,
        precio: product.precio,
        marca: product.marca,
        envioGratis: product.envioGratis,
        full: product.full,
        condicion: product.condicion || 'N/A',
        cuotas: product.cuotas || '',
        url: product.url,
        imagen: product.imagen ? 'Ver imagen' : 'Sin imagen'
      };

      // Aplicar estilo alternado (zebra striping)
      const isEven = rowIndex % 2 === 0;
      row.eachCell(cell => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isEven ? 'FFF5F5F5' : 'FFFFFFFF' }
        };
        
        cell.alignment = {
          vertical: 'middle',
          horizontal: cell.key === 'nombre' ? 'left' : 'center',
          wrapText: cell.key === 'nombre'
        };
        
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
          left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
          bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
          right: { style: 'thin', color: { argb: 'FFE0E0E0' } }
        };

        // Hipervínculo para la URL
        if (cell.key === 'url' && product.url) {
          cell.link = product.url;
          cell.font = {
            color: { argb: 'FF1976D2' },
            underline: true
          };
        }

        // Color condicional para envío gratis y FULL
        if (cell.key === 'envioGratis' && cell.value === 'Sí') {
          cell.font = { color: { argb: 'FF388E3C' }, bold: true };
        }
        
        if (cell.key === 'full' && cell.value === 'Sí') {
          cell.font = { color: { argb: 'FF0288D1' }, bold: true };
        }
      });

      rowIndex++;
    }

    this.logger.success(`${products.length} productos agregados al Excel`);
  }

  /**
   * Embed images in worksheet
   * @param {Array<{row: number, imageBase64: string}>} imageData - Array with row number and base64 image
   * @returns {Promise<void>}
   */
  async embedImages(imageData) {
    if (!this.worksheet) {
      throw new Error('Debe llamar a create() primero');
    }

    for (const item of imageData) {
      try {
        if (!item.imageBase64) continue;

        // Extraer base64 puro (sin el prefix data:image/...)
        const base64Data = item.imageBase64.replace(/^data:image\/\w+;base64,/, '');
        const imageBuffer = Buffer.from(base64Data, 'base64');
        
        // Agregar imagen al workbook
        const imageId = this.workbook.addImage({
          buffer: imageBuffer,
          extension: 'jpeg'
        });

        // Calcular posición de la celda
        const row = this.worksheet.getRow(item.row);
        const col = 11; // Columna K (Imagen)
        
        // Añadir imagen a la celda
        this.worksheet.addImage(imageId, {
          tl: { col: col - 1, row: item.row - 1 },
          ext: { width: 100, height: 100 }
        });

      } catch (error) {
        this.logger.debug(`Error incrustando imagen en fila ${item.row}: ${error.message}`);
      }
    }

    this.logger.success('Imágenes incrustadas en el Excel');
  }

  /**
   * Save workbook to file
   * @param {string} filename - Name of the file (without extension)
   * @returns {Promise<string>} Full path to saved file
   */
  async save(filename = 'productos') {
    if (!this.workbook) {
      throw new Error('No hay workbook para guardar');
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const fullFilename = `${filename}_${timestamp}.xlsx`;
    const filepath = path.join(this.outputDir, fullFilename);

    await this.workbook.xlsx.writeFile(filepath);
    
    this.logger.success(`Excel guardado en: ${filepath}`);
    
    return filepath;
  }

  /**
   * Generate complete Excel file from products
   * @param {Array<Object>} products - Array of product data
   * @param {Array<string>} imageBase64Array - Array of base64 images
   * @param {string} filename - Output filename
   * @returns {Promise<string>} Path to saved file
   */
  async generateFromProducts(products, imageBase64Array = [], filename = 'productos') {
    await this.create();
    await this.addProducts(products);
    
    // Preparar datos de imágenes
    const imageData = [];
    for (let i = 0; i < Math.min(products.length, imageBase64Array.length); i++) {
      if (imageBase64Array[i]) {
        imageData.push({
          row: i + 2, // +2 porque empieza en fila 2 (después del header)
          imageBase64: imageBase64Array[i]
        });
      }
    }
    
    if (imageData.length > 0) {
      await this.embedImages(imageData);
    }
    
    return await this.save(filename);
  }
}

module.exports = ExcelGenerator;
