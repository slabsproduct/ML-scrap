const Logger = require('./Logger');

/**
 * RetryHandler class for managing automatic retries with exponential backoff
 */
class RetryHandler {
  constructor(options = {}) {
    this.maxRetries = options.maxRetries || 3;
    this.baseDelay = options.baseDelay || 1000;
    this.logger = options.logger || new Logger('RetryHandler');
  }

  /**
   * Calculate delay with exponential backoff
   * @param {number} attempt - Current attempt number (0-based)
   * @returns {number} Delay in milliseconds
   */
  _calculateDelay(attempt) {
    return this.baseDelay * Math.pow(2, attempt);
  }

  /**
   * Sleep for specified milliseconds
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise<void>}
   */
  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Check if error is recoverable
   * @param {Error} error - Error to check
   * @returns {boolean} True if error is recoverable
   */
  _isRecoverableError(error) {
    const recoverableErrors = [
      'Timeout',
      'timeout',
      'network',
      'ECONNRESET',
      'ETIMEDOUT',
      'ENOTFOUND',
      'ElementHandle'
    ];
    
    const errorMessage = error.message || '';
    return recoverableErrors.some(err => errorMessage.toLowerCase().includes(err.toLowerCase()));
  }

  /**
   * Execute function with retry logic
   * @param {Function} fn - Async function to execute
   * @param {Object} options - Retry options
   * @param {number} options.maxRetries - Override max retries
   * @param {string} options.operationName - Name of operation for logging
   * @returns {Promise<any>} Result of the function
   * @throws {Error} Last error if all retries failed
   */
  async execute(fn, options = {}) {
    const maxRetries = options.maxRetries || this.maxRetries;
    const operationName = options.operationName || 'Operation';
    
    let lastError;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          const delay = this._calculateDelay(attempt - 1);
          this.logger.warning(`${operationName} - Reintentando (${attempt}/${maxRetries}) después de ${delay}ms...`);
          await this._sleep(delay);
        }
        
        const result = await fn();
        
        if (attempt > 0) {
          this.logger.success(`${operationName} - Exitoso después de ${attempt} reintento(s)`);
        }
        
        return result;
      } catch (error) {
        lastError = error;
        
        if (!this._isRecoverableError(error)) {
          this.logger.error(`${operationName} - Error no recuperable: ${error.message}`);
          throw error;
        }
        
        this.logger.debug(`${operationName} - Intento ${attempt + 1} fallido: ${error.message}`);
        
        if (attempt >= maxRetries) {
          this.logger.error(`${operationName} - Todos los reintentos fallidos después de ${maxRetries} intentos`);
        }
      }
    }
    
    throw lastError;
  }

  /**
   * Execute function with retry logic for page operations
   * @param {Object} page - Playwright page object
   * @param {Function} fn - Async function to execute with page
   * @param {Object} options - Retry options
   * @returns {Promise<any>} Result of the function
   */
  async executeWithPage(page, fn, options = {}) {
    return this.execute(async () => fn(page), options);
  }
}

module.exports = RetryHandler;
