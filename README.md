# The Startup Site Library

A static website portfolio and link management system built with HTML, CSS, JavaScript, and Firebase.

## Setup

1. Clone the repository.
2. Create a file named `config.js` in the root directory.
3. Copy the contents of `config.example.js` into `config.js`.
4. Replace the placeholder values with your Firebase project configuration.

## Deployment

### To GitHub Pages (Live Site)
*   **IMPORTANT:** For the website to work on GitHub Pages, you **MUST** upload `config.js`.
*   Ensure `config.js` is **NOT** in your `.gitignore` file.
*   Run `git add config.js`, `git commit -m "Add config"`, and `git push`.

**Security Warning:** Since your API key will be visible in the GitHub repository, you must set up **HTTP Referrer Restrictions** in the Google Cloud Console to allow only your domain (e.g., `yourusername.github.io`).

## Security Note

This project uses a client-side Firebase connection.
1.  **Database Rules**: Ensure your Firebase Realtime Database Rules are configured to prevent unauthorized deletions.
2.  **API Key**: Go to the Google Cloud Console Credentials, select your API Key, and add "HTTP Referrer restrictions" to allow only your specific domain (e.g., `your-site.netlify.app`).

## Features
*   Dynamic Project Grid
*   Admin Panel (Hidden via PIN)
*   Like, Comment, and Share functionality
*   Contact Form with Gmail integration