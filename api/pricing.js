/* GET /api/pricing — retired 17 Dec 2026 (CEO): SkillGrow prices are no longer published on the website.
 * Always 404 with no body data, so nothing here can show HQ's prices. */
module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 404;
  return res.end(JSON.stringify({ products: null }));
};
