export function urlController(service, baseUrl) {
  return {
    create(req, res) {
      const link = service.create(res.locals.input)
      const shortUrl = baseUrl + '/r/' + link.code
      res.status(201).location(shortUrl).json({ ...link, shortUrl })
    },
    redirect(req, res) {
      const target = service.resolve(res.locals.code, req.method === 'GET')
      res.set('Cache-Control', 'no-store').redirect(302, target)
    },
    analytics(req, res) {
      res.json(service.analytics(res.locals.code))
    }
  }
}
