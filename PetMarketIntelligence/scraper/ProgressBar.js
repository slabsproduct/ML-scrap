const cliProgress = require('cli-progress');
const chalk = require('chalk');

/**
 * ProgressBar class for visual progress indication
 */
class ProgressBar {
  constructor() {
    this.bars = {};
  }

  /**
   * Create a new progress bar
   * @param {string} name - Name identifier for the bar
   * @param {number} total - Total number of items
   * @param {string} label - Label to display
   */
  create(name, total, label = 'Progreso') {
    this.bars[name] = new cliProgress.SingleBar({
      format: `${label} ${chalk.cyan('{bar}')} ${chalk.green('{percentage}%')} | ${chalk.yellow('{value}/{total}')} productos`,
      barCompleteChar: '█',
      barIncompleteChar: '░',
      hideCursor: true
    }, {
      stopOnComplete: false
    });

    this.bars[name].start(total, 0);
  }

  /**
   * Update progress bar value
   * @param {string} name - Name identifier for the bar
   * @param {number} value - Current value
   */
  update(name, value) {
    if (this.bars[name]) {
      this.bars[name].update(value);
    }
  }

  /**
   * Increment progress bar by one
   * @param {string} name - Name identifier for the bar
   */
  increment(name) {
    if (this.bars[name]) {
      this.bars[name].increment();
    }
  }

  /**
   * Stop and remove progress bar
   * @param {string} name - Name identifier for the bar
   */
  stop(name) {
    if (this.bars[name]) {
      this.bars[name].stop();
      delete this.bars[name];
    }
  }

  /**
   * Stop all progress bars
   */
  stopAll() {
    Object.keys(this.bars).forEach(name => {
      this.stop(name);
    });
  }

  /**
   * Show image download progress
   * @param {number} current - Current image number
   * @param {number} total - Total images to download
   */
  showImageProgress(current, total) {
    const percentage = Math.round((current / total) * 100);
    const barLength = 30;
    const filled = Math.round((current / total) * barLength);
    const empty = barLength - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    
    process.stdout.write(`\rDescargando imágenes: ${chalk.cyan(bar)} ${chalk.green(percentage)}% | ${chalk.yellow(`${current}/${total}`)}`);
    
    if (current >= total) {
      console.log();
    }
  }

  /**
   * Show Excel generation progress
   * @param {string} message - Status message
   */
  showExcelProgress(message) {
    process.stdout.write(`\rGenerando Excel: ${chalk.green('▓▓▓▓▓▓▓▓▓▓')} ${chalk.yellow(message)}`);
    if (message === 'Completado!') {
      console.log();
    }
  }
}

module.exports = ProgressBar;
