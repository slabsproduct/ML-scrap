const chalk = require('chalk');

/**
 * Logger class for formatted console output with colors and timestamps
 */
class Logger {
  constructor(prefix = 'MarketScraper') {
    this.prefix = prefix;
    this.colors = {
      info: chalk.blue,
      success: chalk.green,
      warning: chalk.yellow,
      error: chalk.red,
      debug: chalk.gray
    };
  }

  /**
   * Get current timestamp in HH:MM:SS format
   * @returns {string} Formatted timestamp
   */
  _getTimestamp() {
    const now = new Date();
    return now.toLocaleTimeString('es-AR', { hour12: false });
  }

  /**
   * Format log message with timestamp and level
   * @param {string} level - Log level
   * @param {string} message - Message to log
   * @param {Function} colorFn - Chalk color function
   * @returns {string} Formatted log string
   */
  _format(level, message, colorFn) {
    const timestamp = this._getTimestamp();
    return `${chalk.gray(`[${timestamp}]`)} ${colorFn.bold(`[${level}]`)} ${message}`;
  }

  /**
   * Log info message
   * @param {string} message - Message to log
   */
  info(message) {
    console.log(this._format('INFO', message, this.colors.info));
  }

  /**
   * Log success message
   * @param {string} message - Message to log
   */
  success(message) {
    console.log(this._format('SUCCESS', message, this.colors.success));
  }

  /**
   * Log warning message
   * @param {string} message - Message to log
   */
  warning(message) {
    console.log(this._format('WARNING', message, this.colors.warning));
  }

  /**
   * Log error message
   * @param {string} message - Message to log
   */
  error(message) {
    console.log(this._format('ERROR', message, this.colors.error));
  }

  /**
   * Log debug message
   * @param {string} message - Message to log
   */
  debug(message) {
    console.log(this._format('DEBUG', message, this.colors.debug));
  }

  /**
   * Log a table of data
   * @param {Array<Object>} data - Array of objects to display as table
   */
  table(data) {
    console.table(data);
  }

  /**
   * Log a section header
   * @param {string} title - Section title
   */
  section(title) {
    const line = '═'.repeat(50);
    console.log(chalk.cyan.bold(`\n${line}`));
    console.log(chalk.cyan.bold(`  ${title}`));
    console.log(chalk.cyan.bold(`${line}\n`));
  }
}

module.exports = Logger;
