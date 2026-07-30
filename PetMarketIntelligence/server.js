require('dotenv').config();
const express = require('express');
const path = require('path');
const MercadoLibreScraper = require('./scraper/MercadoLibreScraper');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Store active scrapers for progress tracking
const activeScrapers = new Map();

// Route: Home page
app.get('/', (req, res) => {
  res.render('index', { 
    title: 'Mercado Libre Market Research',
    maxProducts: process.env.MAX_PRODUCTS || 50
  });
});

// Route: Start scraping
app.post('/scrape', async (req, res) => {
  const { url, maxProducts } = req.body;

  if (!url) {
    return res.status(400).json({ error: 'URL es requerida' });
  }

  try {
    // Create scraper instance
    const scraper = new MercadoLibreScraper({
      maxProducts: parseInt(maxProducts) || parseInt(process.env.MAX_PRODUCTS) || 50
    });

    // Generate unique session ID
    const sessionId = Date.now().toString();
    activeScrapers.set(sessionId, { scraper, status: 'running', progress: 0 });

    // Start scraping in background
    const scrapePromise = scraper.scrape(url, (progressData) => {
      const session = activeScrapers.get(sessionId);
      if (session) {
        session.progress = progressData;
      }
    });

    // Handle completion
    scrapePromise.then(result => {
      const session = activeScrapers.get(sessionId);
      if (session) {
        session.status = 'completed';
        session.result = result;
      }
    }).catch(error => {
      const session = activeScrapers.get(sessionId);
      if (session) {
        session.status = 'error';
        session.error = error.message;
      }
    });

    // Return session ID immediately
    res.json({ 
      success: true, 
      sessionId,
      message: 'Scraping iniciado'
    });

  } catch (error) {
    console.error('Error starting scrape:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Get progress
app.get('/progress/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const session = activeScrapers.get(sessionId);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({
    status: session.status,
    progress: session.progress,
    result: session.result,
    error: session.error
  });
});

// Route: Download Excel file
app.get('/download/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const session = activeScrapers.get(sessionId);

  if (!session || !session.result || !session.result.excelPath) {
    return res.status(404).json({ error: 'Archivo no disponible' });
  }

  try {
    const filePath = session.result.excelPath;
    const fileName = path.basename(filePath);
    
    res.download(filePath, fileName, (err) => {
      if (err) {
        console.error('Error downloading file:', err);
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Route: Cancel scraping\napp.post('/cancel', async (req, res) => {\n  const { sessionId } = req.body;\n  \n  if (!sessionId) {\n    return res.status(400).json({ error: 'Session ID requerido' });\n  }\n  \n  const session = activeScrapers.get(sessionId);\n  \n  if (!session) {\n    return res.status(404).json({ error: 'Session not found' });\n  }\n  \n  try {\n    // Signal the scraper to stop\n    if (session.scraper && typeof session.scraper.stop === 'function') {\n      await session.scraper.stop();\n    }\n    \n    // Mark as cancelled but keep partial results\n    session.status = 'cancelled';\n    \n    // Get partial results if available\n    const partialResult = session.scraper.getPartialResults ? session.scraper.getPartialResults() : null;\n    \n    res.json({ \n      success: true, \n      message: 'Scraping cancelado exitosamente',\n      result: partialResult || { productsCount: 0, pagesScraped: 0 }\n    });\n  } catch (error) {\n    console.error('Error cancelling scrape:', error);\n    res.status(500).json({ error: error.message });\n  }\n});

// Route: Cleanup old sessions
app.post('/cleanup', (req, res) => {
  const { sessionId } = req.body;
  
  if (sessionId && activeScrapers.has(sessionId)) {
    const session = activeScrapers.get(sessionId);
    if (session.scraper) {
      session.scraper.close().catch(() => {});
    }
    activeScrapers.delete(sessionId);
    res.json({ success: true, message: 'Session cleaned up' });
  } else {
    res.json({ success: false, message: 'Session not found' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🛒  Mercado Libre Market Research Tool                  ║
║                                                           ║
║   Servidor corriendo en: http://localhost:${PORT}          ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
