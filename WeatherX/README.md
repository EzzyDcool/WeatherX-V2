# WeatherX ForeCasts

A modern, high-fidelity mobile weather application built with raw HTML, CSS, and vanilla JavaScript. Features dynamic weather themes, 8-bit arcade modes, 3D animated assets, and a fully functional live peer-to-peer support chat interface.

## 🚀 GitHub Pages Deployment

This project has been set up with a **GitHub Actions CI/CD Pipeline** to immediately host your weather app for the world to see! 

### How it works:
1. Whenever you commit and push changes to your `main` or `master` branch on GitHub, the automated workflow (`.github/workflows/deploy.yml`) is triggered.
2. It fetches your latest code and prepares it for production.
3. It securely deploys your code to **GitHub Pages**. 
4. The service worker (`sw.js`) and manifest (`manifest.json`) have inherently been structured with relative paths (`./`), which ensures that the app flawlessly installs as a PWA directly from the GitHub Pages repository sublink (e.g., `https://your-username.github.io/WeatherX/`).

### Local Development
No dependencies, npm, or build tools are required! 
To edit or preview the app locally, simply open `index.html` in your browser or use an extension like VS Code Live Server.
