const { getReleaseConfig } = require('./release.config.mjs');

const { base } = getReleaseConfig();
const performanceSeverity = process.env.GITHUB_ACTIONS === 'true' ? 'error' : 'warn';
const baseURL = new URL(base.replace(/\/$/, '') + '/', 'http://127.0.0.1:4372');

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run preview -- --host 127.0.0.1 --port 4372 --strictPort',
      startServerReadyPattern: '127[.]0[.]0[.]1:4372',
      url: ['', 'farmhouse/', 'stay/', 'events/', 'gallery/', 'visit/', 'inquiries/', 'faq/', 'about-this-concept/', 'privacy/'].map((path) => new URL(path, baseURL).href),
      numberOfRuns: 3,
    },
    assert: {
      assertions: {
        'categories:performance': [performanceSeverity, { minScore: 0.95 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': [performanceSeverity, { minScore: 0.95 }],
      },
    },
    upload: { target: 'filesystem', outputDir: './.lighthouseci/reports' },
  },
};
