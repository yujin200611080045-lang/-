// Standard Node HTTP entry point for Render or any standalone Node host.
const http = require('node:http');
const handler = require('./api/music.js');
const petVideoDownload = require('./api/pet-video-download.js');
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.status = function (code) { this.statusCode = code; return this; };
  res.json = function (body) {
    this.setHeader('Content-Type', 'application/json; charset=utf-8');
    return this.end(JSON.stringify(body));
  };
  if (url.pathname === '/api/pet-video-download') return petVideoDownload(req, res);
  if (url.pathname !== '/api/music') return res.status(404).json({ error: 'Not found' });
  req.query = Object.fromEntries(url.searchParams);
  await handler(req, res);
});
if (require.main === module) {
  server.listen(Number(process.env.PORT || 10000), '0.0.0.0', () => console.log('Music service listening'));
}
module.exports = server;
