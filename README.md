

# Primes

A lightweight, browser-based interface for exploring and visualizing prime numbers. Built on top of [HTML5 Boilerplate](https://html5boilerplate.com/), this project provides a cross-browser, production-ready frontend foundation optimized for interactive canvas rendering and parameter-driven data exploration.

## Features
- **Responsive UI Layout**: Flexbox-based navigation bar (`.nav`) and full-viewport content area (`.content`)
- **Visualization Canvas**: Dedicated container (`#canvasImg`) for rendering prime number patterns or cellular automata
- **Interactive Panels**: Monospace-styled sections for parameter input (`#cellParams`) and detailed cell/number information (`#cellDetails`)
- **Cross-Browser Compatibility**: Includes `normalize.css` v8.0.0 and H5BP's optimized base styles
- **Developer-Friendly**: Comprehensive documentation for CSS, JavaScript, server configuration, and browser extensions

## Installation
No build tools or package managers are required. Clone the repository and navigate to the project directory:
```bash
git clone https://github.com/acmegeek/primes.git
cd primes
```

## Usage
1. **Local Preview**: Open the main HTML entry file (e.g., `index.html`) in any modern web browser.
2. **Development Server** (Recommended): Serve the files using a local static server to avoid CORS issues and enable live reloading:
   ```bash
   # Python 3
   python -m http.server 8000
   # Or using Node.js
   npx serve .
   ```
3. Visit `http://localhost:8000` to interact with the interface. Adjust parameters via the UI controls and observe the canvas visualization in real-time.

## Project Structure
```
├── 404.html              # Custom 404 error page
├── browserconfig.xml     # Windows 8/IE pinned site tile configuration
├── css/
│   ├── main.css          # Custom layout styles & H5BP base CSS
│   └── normalize.css     # Cross-browser CSS normalization
├── doc/                  # HTML5 Boilerplate documentation (CSS, JS, server config, etc.)
├── js/
│   └── plugins.js        # JavaScript plugin stub & console polyfill
└── README.md
```

## Documentation
Detailed guidance on extending the project, configuring server headers, optimizing CSS/JS, and integrating third-party services is available in the `doc/` directory.

## License
This project is built upon [HTML5 Boilerplate](https://github.com/h5bp/html5-boilerplate), which is released under the [MIT License](https://opensource.org/licenses/MIT). Custom modifications and assets follow the same permissive licensing terms.
