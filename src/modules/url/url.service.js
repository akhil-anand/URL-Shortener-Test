import { randomBytes } from 'node:crypto'
import { check } from '../../common/utils/check.js'

export function urlService(repository, clock = () => new Date().toISOString()) {
  function find(code) {
    const link = repository.find(code)
    check(link, 'Short link not found', 404)
    return link
  }

  return {
    /**
     * @param {import('./url.interface.js').CreateUrl} input
     * @returns {import('./url.interface.js').Link}
     */
    create({ url, code }) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const key = code ?? randomBytes(6).toString('base64url')
        const link = repository.create(key, url, clock())
        if (link) return link
        check(code === undefined, 'Code already in use', 409)
      }
      check(false, 'Unable to allocate a code', 503)
    },

    resolve(code, countClick) {
      const link = find(code)
      if (countClick) repository.record(link.id, clock())
      return link.url
    },

    /** @returns {import('./url.interface.js').Analytics} */
    analytics(code) {
      const { id, ...link } = find(code)
      const rows = repository.history(id)
      return {
        ...link,
        totalClicks: rows.reduce((sum, row) => sum + row.clicks, 0),
        lastClickedAt: rows[0]?.lastClick ?? null,
        daily: rows.map(({ day, clicks }) => ({ day, clicks }))
      }
    }
  }
}
