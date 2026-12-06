const { isIP } = require('node:net');
const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function configureProxy(app) {
  const proxyApi = createProxyMiddleware({ target: 'http://127.0.0.1:5000' });

  app.use('/api', (req, res, next) => {
    const host = req.hostname?.replace(/^\[|\]$/g, '');
    if (host !== 'localhost' && !isIP(host ?? '')) {
      return res.sendStatus(403);
    }
    return proxyApi(req, res, next);
  });
};
