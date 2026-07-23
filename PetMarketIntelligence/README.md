# 🛒 Mercado Libre Argentina Market Research Tool

Herramienta profesional de investigación de mercado para Mercado Libre Argentina. Extrae datos de productos automáticamente y genera informes profesionales en Excel con imágenes incrustadas.

## 📋 Características

- ✅ **Arquitectura basada en clases** - Código modular siguiendo principios SOLID
- ✅ **Playwright con Locators** - Resistente a cambios del HTML
- ✅ **Comportamiento humano** - User agents rotativos, delays aleatorios, scroll suave
- ✅ **Logs bonitos en consola** - Colores con chalk, formato profesional
- ✅ **Barras de progreso visuales** - Seguimiento en tiempo real
- ✅ **Paginación automática inteligente** - Navegación automática entre páginas
- ✅ **Sistema de reintentos robusto** - Backoff exponencial
- ✅ **Descarga de imágenes** - Guardado local y base64 para Excel
- ✅ **Excel profesional** - Con ExcelJS, imágenes incrustadas, hipervínculos, styling
- ✅ **Interfaz web moderna** - UI intuitiva con progreso en tiempo real

## 🏗️ Estructura del Proyecto

```
PetMarketIntelligence/
├── scraper/
│   ├── Logger.js           # Logs formateados con colores
│   ├── ProgressBar.js      # Barras de progreso visuales
│   ├── RetryHandler.js     # Reintentos con backoff exponencial
│   ├── ProductExtractor.js # Extracción usando Playwright Locators
│   ├── PageNavigator.js    # Navegación y paginación
│   ├── ImageDownloader.js  # Descarga y gestión de imágenes
│   ├── ExcelGenerator.js   # Generación de Excel profesional
│   └── MercadoLibreScraper.js # Clase principal orquestadora
├── public/
│   ├── css/
│   │   └── styles.css      # Estilos de la interfaz web
│   └── js/
│       └── app.js          # Frontend JavaScript
├── views/
│   └── index.ejs           # Plantilla de la interfaz web
├── images/                  # Imágenes descargadas (auto-generado)
├── output/                  # Archivos Excel generados (auto-generado)
├── server.js               # Servidor Express
├── package.json            # Dependencias
├── .env.example            # Ejemplo de configuración
└── README.md               # Este archivo
```

## 🚀 Instalación

### 1. Instalar dependencias

```bash
cd PetMarketIntelligence
npm install
```

### 2. Instalar browsers de Playwright

```bash
npx playwright install
```

### 3. Configurar variables de entorno (opcional)

Copiar `.env.example` a `.env` y ajustar valores:

```bash
cp .env.example .env
```

Variables disponibles:
- `MAX_PRODUCTS=50` - Máximo de productos a scrapear
- `MAX_RETRIES=3` - Máximo de reintentos
- `TIMEOUT=60000` - Timeout en milisegundos
- `VIEWPORT_WIDTH=1920` - Ancho del viewport
- `VIEWPORT_HEIGHT=1080` - Alto del viewport
- `HEADLESS=true` - Modo headless del browser
- `PORT=3000` - Puerto del servidor

## 💻 Uso

### Iniciar el servidor

```bash
npm start
```

### Acceder a la interfaz web

Abrir navegador en: **http://localhost:3000**

### Pasos para scrapear:

1. Pegar URL de búsqueda de Mercado Libre Argentina
   - Ejemplo: `https://listado.mercadolibre.com.ar/auriculares-inalambricos`
2. Configurar cantidad máxima de productos (default: 50)
3. Hacer clic en "Iniciar Scraping"
4. Esperar a que se complete el proceso
5. Descargar el archivo Excel generado

## 📊 Datos Extraídos

Cada producto incluye:

| Campo | Descripción |
|-------|-------------|
| Posición | Número en los resultados de búsqueda |
| Página | Número de página donde se encontró |
| Nombre | Título completo del producto |
| Precio | Precio actual |
| Marca | Marca del producto |
| Envío Gratis | Sí/No |
| FULL | Sí/No (mercado envío full) |
| Condición | Nuevo/Usado |
| Cuotas | Información de financiación |
| URL | Link directo al producto |
| Imagen | Imagen incrustada en Excel |

## 🎯 Clases Implementadas

### `MercadoLibreScraper`
Clase principal que orquesta todo el proceso de scraping.

### `PageNavigator`
Maneja navegación entre páginas con comportamiento humano.

### `ProductExtractor`
Extrae datos usando Playwright Locators (NO selectores CSS directos).

### `ImageDownloader`
Descarga imágenes y las convierte a base64.

### `ExcelGenerator`
Genera archivos Excel profesionales con:
- Header con fondo azul
- Filas alternadas (zebra striping)
- Hipervínculos clickeables
- Imágenes incrustadas
- Primera fila congelada

### `Logger`
Sistema de logs con colores y timestamps.

### `ProgressBar`
Muestra progreso visual en consola.

### `RetryHandler`
Maneja reintentos automáticos con backoff exponencial.

## 🔧 Ejemplo de Uso Programático

```javascript
const MercadoLibreScraper = require('./scraper/MercadoLibreScraper');

async function main() {
  const scraper = new MercadoLibreScraper({
    maxProducts: 50
  });

  try {
    await scraper.initialize();
    
    const result = await scraper.scrape(
      'https://listado.mercadolibre.com.ar/juguetes-perros'
    );
    
    console.log(`Productos extraídos: ${result.productsCount}`);
    console.log(`Archivo Excel: ${result.excelPath}`);
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await scraper.close();
  }
}

main();
```

## 🛡️ Características de Robustez

- **Locators resistentes**: Usa `page.locator()` en lugar de selectores CSS directos
- **Reintentos automáticos**: Backoff exponencial (1s, 2s, 4s)
- **Manejo de errores**: Try-catch en todos los métodos async
- **Validación de URLs**: Solo acepta URLs de mercadolibre.com.ar
- **Límite de productos**: Configurable, default 50
- **Timeouts configurables**: Para todas las operaciones

## 📝 Notas Importantes

1. **Uso responsable**: Esta herramienta es para fines de investigación de mercado. No uses para spam o actividades maliciosas.

2. **Rate limiting**: El scraper incluye delays automáticos para no sobrecargar los servidores de Mercado Libre.

3. **Cambios en el HTML**: Si Mercado Libre cambia su estructura HTML, puede ser necesario actualizar los locators en `ProductExtractor.js`.

4. **Imágenes**: Las imágenes se guardan temporalmente en la carpeta `images/` y se incrustan en el Excel como base64.

## 📄 Licencia

MIT License - Uso libre bajo tu propia responsabilidad.

## 🤝 Soporte

Para reportar bugs o sugerencias, por favor crear un issue en el repositorio.

---

**Desarrollado con ❤️ para investigación de mercado en Argentina**
