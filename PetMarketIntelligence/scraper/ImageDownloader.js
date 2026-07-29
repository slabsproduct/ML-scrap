const axios = require('axios');
const fs = require('fs-extra');
const path = require('path');
const Logger = require('./Logger');

/**
 * ImageDownloader class for downloading and managing product images
 */
class ImageDownloader {
  constructor(options = {}) {
    this.imagesDir = options.imagesDir || path.join(process.cwd(), 'images');
    this.logger = options.logger || new Logger('ImageDownloader');
    this.timeout = options.timeout || 10000;
    
    // Asegurar que el directorio existe
    this._ensureDirectory();
  }

  /**
   * Ensure images directory exists
   * @private
   */
  _ensureDirectory() {
    if (!fs.existsSync(this.imagesDir)) {
      fs.mkdirSync(this.imagesDir, { recursive: true });
      this.logger.info(`Directorio de imágenes creado: ${this.imagesDir}`);
    }
  }

  /**
   * Generate unique filename for image
   * @param {string} url - Image URL
   * @param {number} index - Product index
   * @returns {string} Unique filename
   * @private
   */
  _generateFilename(url, index) {
    const ext = path.extname(new URL(url, 'https://example.com').pathname) || '.jpg';
    const timestamp = Date.now();
    return `product_${index}_${timestamp}${ext}`;
  }

  /**
   * Download a single image
   * @param {string} url - Image URL to download
   * @param {number} index - Product index for filename
   * @returns {Promise<Object|null>} Image info object or null if failed
   */
  async download(url, index) {
    if (!url || url.trim() === '') {
      this.logger.debug('URL de imagen vacía, saltando descarga');
      return null;
    }

    try {
      // Normalizar URL (manejar URLs relativas)
      const imageUrl = url.startsWith('http') ? url : `https:${url}`;
      
      const filename = this._generateFilename(imageUrl, index);
      const filepath = path.join(this.imagesDir, filename);

      // Descargar imagen con axios
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
          'Accept-Language': 'es-AR,es;q=0.9,en;q=0.8'
        }
      });

      // Guardar archivo
      await fs.writeFile(filepath, response.data);
      
      this.logger.debug(`Imagen descargada: ${filename}`);
      
      return {
        filename,
        filepath,
        url: imageUrl,
        size: response.data.length
      };
    } catch (error) {
      this.logger.debug(`Error descargando imagen ${url}: ${error.message}`);
      return null;
    }
  }

  /**
   * Download multiple images
   * @param {Array<{url: string, index: number}>} images - Array of image objects with url and index
   * @param {Function} progressCallback - Callback for progress updates
   * @returns {Promise<Array<Object>>} Array of downloaded image info
   */
  async downloadAll(images, progressCallback = null) {
    const results = [];
    let completed = 0;

    for (const image of images) {
      const result = await this.download(image.url, image.index);
      
      if (result) {
        results.push(result);
      }
      
      completed++;
      
      if (progressCallback) {
        progressCallback(completed, images.length);
      }
    }

    this.logger.success(`${results.length}/${images.length} imágenes descargadas exitosamente`);
    return results;
  }

  /**
   * Convert image file to base64
   * @param {string} filepath - Path to image file
   * @returns {Promise<string|null>} Base64 string or null if failed
   */
  async getBase64(filepath) {
    try {
      if (!fs.existsSync(filepath)) {
        this.logger.debug(`Archivo no encontrado: ${filepath}`);
        return null;
      }

      const data = await fs.readFile(filepath);
      const base64 = data.toString('base64');
      const ext = path.extname(filepath).slice(1);
      
      return `data:image/${ext};base64,${base64}`;
    } catch (error) {
      this.logger.debug(`Error convirtiendo a base64 ${filepath}: ${error.message}`);
      return null;
    }
  }

  /**
   * Get base64 from image URL directly (without saving)
   * @param {string} url - Image URL
   * @returns {Promise<string|null>} Base64 string or null if failed
   */
  async getUrlAsBase64(url) {
    try {
      const imageUrl = url.startsWith('http') ? url : `https:${url}`;
      
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8'
        }
      });

      const base64 = Buffer.from(response.data).toString('base64');
      const contentType = response.headers['content-type'] || 'image/jpeg';
      
      return `data:${contentType};base64,${base64}`;
    } catch (error) {
      this.logger.debug(`Error obteniendo base64 de URL ${url}: ${error.message}`);
      return null;
    }
  }

  /**
   * Clean up old images from directory
   * @param {number} maxAgeHours - Maximum age in hours
   * @returns {Promise<number>} Number of files deleted
   */
  async cleanup(maxAgeHours = 24) {
    const now = Date.now();
    const maxAge = maxAgeHours * 60 * 60 * 1000;
    let deleted = 0;

    const files = await fs.readdir(this.imagesDir);
    
    for (const file of files) {
      const filepath = path.join(this.imagesDir, file);
      const stats = await fs.stat(filepath);
      
      if (now - stats.mtimeMs > maxAge) {
        await fs.unlink(filepath);
        deleted++;
      }
    }

    if (deleted > 0) {
      this.logger.info(`${deleted} imágenes antiguas eliminadas`);
    }
    
    return deleted;
  }

  /**
   * Get total size of images directory
   * @returns {Promise<number>} Size in bytes
   */
  async getTotalSize() {
    const files = await fs.readdir(this.imagesDir);
    let totalSize = 0;

    for (const file of files) {
      const filepath = path.join(this.imagesDir, file);
      const stats = await fs.stat(filepath);
      totalSize += stats.size;
    }

    return totalSize;
  }
}

module.exports = ImageDownloader;
