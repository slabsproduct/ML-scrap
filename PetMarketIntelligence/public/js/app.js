// Mercado Libre Market Research Tool - Frontend JavaScript

let currentSessionId = null;
let progressInterval = null;
let isCancelled = false;

// Elementos del DOM
const elements = {
  form: document.getElementById('scrapeForm'),
  searchUrl: document.getElementById('searchUrl'),
  maxProducts: document.getElementById('maxProducts'),
  startBtn: document.getElementById('startBtn'),
  cancelBtn: document.getElementById('cancelBtn'),
  progressSection: document.getElementById('progressSection'),
  resultSection: document.getElementById('resultSection'),
  mainProgressBar: document.getElementById('mainProgressBar'),
  progressText: document.getElementById('progressText'),
  statusValue: document.getElementById('statusValue'),
  productsCount: document.getElementById('productsCount'),
  currentPage: document.getElementById('currentPage'),
  imageProgress: document.getElementById('imageProgress'),
  imageProgressBar: document.getElementById('imageProgressBar'),
  imageProgressText: document.getElementById('imageProgressText'),
  excelProgress: document.getElementById('excelProgress'),
  excelProgressText: document.getElementById('excelProgressText'),
  totalProducts: document.getElementById('totalProducts'),
  totalPages: document.getElementById('totalPages'),
  downloadBtn: document.getElementById('downloadBtn'),
  newScrapeBtn: document.getElementById('newScrapeBtn'),
  errorMessage: document.getElementById('errorMessage'),
  cancelledMessage: document.getElementById('cancelledMessage'),
  resultTitle: document.getElementById('resultTitle')
};

// Event Listeners
elements.form.addEventListener('submit', handleFormSubmit);
elements.newScrapeBtn.addEventListener('click', resetForm);
elements.cancelBtn.addEventListener('click', handleCancel);

/**
 * Handle form submission
 */
async function handleFormSubmit(e) {
  e.preventDefault();
  
  const url = elements.searchUrl.value.trim();
  const maxProducts = elements.maxProducts.value;

  if (!url) {
    alert('Por favor ingresá una URL válida');
    return;
  }

  // Validate URL is from Mercado Libre Argentina
  try {
    const parsedUrl = new URL(url);
    if (!parsedUrl.hostname.includes('mercadolibre.com.ar')) {
      alert('La URL debe ser de Mercado Libre Argentina (mercadolibre.com.ar)');
      return;
    }
  } catch {
    alert('URL inválida. Por favor verificá el formato.');
    return;
  }

  // Disable button and show progress section
  isCancelled = false;
  setLoadingState(true);
  elements.progressSection.style.display = 'block';
  elements.resultSection.style.display = 'none';
  elements.errorMessage.style.display = 'none';
  elements.cancelledMessage.style.display = 'none';
  elements.cancelBtn.disabled = false;
  elements.cancelBtn.innerHTML = '⛔ Cancelar y Guardar Parcial';

  try {
    // Start scraping
    const response = await fetch('/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url, maxProducts })
    });

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Error al iniciar el scraping');
    }

    currentSessionId = data.sessionId;
    
    // Start polling for progress
    startProgressPolling();

  } catch (error) {
    showError(error.message);
    setLoadingState(false);
  }
}

/**
 * Handle cancel button click
 */
async function handleCancel() {
  if (!currentSessionId || isCancelled) return;
  
  if (!confirm('¿Estás seguro de que deseas cancelar el scraping? Se guardarán los datos parciales recolectados hasta el momento.')) {
    return;
  }
  
  isCancelled = true;
  elements.cancelBtn.disabled = true;
  elements.cancelBtn.innerHTML = '⏳ Cancelando...';
  
  try {
    const response = await fetch('/cancel', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ sessionId: currentSessionId })
    });
    
    const data = await response.json();
    
    if (data.success) {
      // Show cancelled state
      clearInterval(progressInterval);
      showCancelled(data.result);
    } else {
      throw new Error(data.error || 'Error al cancelar');
    }
  } catch (error) {
    console.error('Error cancelling:', error);
    showError('Error al cancelar: ' + error.message);
  }
}

/**
 * Start polling for progress updates
 */
function startProgressPolling() {
  progressInterval = setInterval(async () => {
    if (!currentSessionId) return;

    try {
      const response = await fetch(`/progress/${currentSessionId}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          clearInterval(progressInterval);
          showError('Sesión no encontrada');
          return;
        }
      }

      const data = await response.json();
      updateProgress(data);

      // Check if completed or error
      if (data.status === 'completed') {
        clearInterval(progressInterval);
        showResult(data.result);
      } else if (data.status === 'error') {
        clearInterval(progressInterval);
        showError(data.error || 'Error desconocido');
      }

    } catch (error) {
      console.error('Error getting progress:', error);
    }
  }, 1000); // Poll every second
}

/**
 * Update progress UI
 */
function updateProgress(data) {
  const { progress, status } = data;

  if (!progress) return;

  // Update based on progress type
  if (progress.type === 'image') {
    elements.imageProgress.style.display = 'block';
    const percentage = (progress.current / progress.total) * 100;
    elements.imageProgressBar.style.width = `${percentage}%`;
    elements.imageProgressText.textContent = `${progress.current}/${progress.total}`;
  } else if (progress.type === 'excel') {
    elements.excelProgress.style.display = 'block';
    elements.excelProgressText.textContent = progress.status;
  } else {
    // Main progress (products scraped)
    const productsData = progress.products || {};
    const count = productsData.count || 0;
    const max = parseInt(elements.maxProducts.value) || 50;
    const percentage = (count / max) * 100;
    
    elements.mainProgressBar.style.width = `${Math.min(percentage, 100)}%`;
    elements.progressText.textContent = `Extraídos ${count} productos...`;
    elements.productsCount.textContent = count;
    
    if (productsData.currentPage) {
      elements.currentPage.textContent = productsData.currentPage;
    }
  }

  // Update status
  if (status === 'running') {
    elements.statusValue.textContent = 'En progreso';
    elements.statusValue.className = 'status-value running';
  }
}

/**
 * Show result section
 */
function showResult(result) {
  setLoadingState(false);
  elements.progressSection.style.display = 'none';
  elements.resultSection.style.display = 'block';

  // Update summary
  elements.totalProducts.textContent = result.productsCount || 0;
  elements.totalPages.textContent = result.pagesScraped || 1;

  // Setup download button
  elements.downloadBtn.href = `/download/${currentSessionId}`;

  // Update status color
  elements.statusValue.textContent = 'Completado';
  elements.statusValue.className = 'status-value completed';
}

/**
 * Show cancelled state
 */
function showCancelled(result) {
  setLoadingState(false);
  elements.progressSection.style.display = 'none';
  elements.resultSection.style.display = 'block';
  elements.cancelledMessage.style.display = 'block';

  // Update summary with partial results
  elements.totalProducts.textContent = result.productsCount || 0;
  elements.totalPages.textContent = result.pagesScraped || 0;

  // Setup download button
  elements.downloadBtn.href = `/download/${currentSessionId}`;

  // Update status color
  elements.statusValue.textContent = 'Cancelado';
  elements.statusValue.className = 'status-value cancelled';
  
  // Update result title
  elements.resultTitle.textContent = '⚠️ Scraping Cancelado';
}

/**
 * Show error message
 */
function showError(message) {
  setLoadingState(false);
  elements.errorMessage.textContent = `❌ ${message}`;
  elements.errorMessage.style.display = 'block';
  elements.statusValue.textContent = 'Error';
  elements.statusValue.className = 'status-value error';
}

/**
 * Reset form for new scrape
 */
function resetForm() {
  // Cleanup previous session
  if (currentSessionId) {
    fetch('/cleanup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ sessionId: currentSessionId })
    }).catch(() => {});
  }

  currentSessionId = null;
  
  // Reset UI
  elements.form.reset();
  elements.progressSection.style.display = 'none';
  elements.resultSection.style.display = 'none';
  elements.errorMessage.style.display = 'none';
  elements.cancelledMessage.style.display = 'none';
  
  // Reset progress bars
  elements.mainProgressBar.style.width = '0%';
  elements.imageProgressBar.style.width = '0%';
  elements.imageProgress.style.display = 'none';
  elements.excelProgress.style.display = 'none';
  
  // Reset status
  elements.statusValue.textContent = 'En progreso';
  elements.statusValue.className = 'status-value running';
  elements.resultTitle.textContent = '✅ Scraping Completado!';
  
  setLoadingState(false);
}

/**
 * Set loading state
 */
function setLoadingState(loading) {
  elements.startBtn.disabled = loading;
  
  if (loading) {
    elements.startBtn.innerHTML = '<span class="spinner"></span> Procesando...';
  } else {
    elements.startBtn.innerHTML = '🚀 Iniciar Scraping';
  }
}

// Clean up on page unload
window.addEventListener('beforeunload', () => {
  if (progressInterval) {
    clearInterval(progressInterval);
  }
});

console.log('Mercado Libre Market Research Tool loaded successfully!');
