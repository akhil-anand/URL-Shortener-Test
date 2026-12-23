export function urlRepository(db) {
  const insert = db.prepare(`
    INSERT INTO urls (code, destination, created_at) VALUES (?, ?, ?)
    ON CONFLICT(code) DO NOTHING
    RETURNING code, destination AS url, created_at AS createdAt`)
  const find = db.prepare(`
    SELECT id, code, destination AS url, created_at AS createdAt FROM urls WHERE code = ?`)
  const increment = db.prepare(`
    INSERT INTO daily_clicks (url_id, day, last_click) VALUES (?, ?, ?)
    ON CONFLICT(url_id, day) DO UPDATE SET
      clicks = clicks + 1, last_click = MAX(last_click, excluded.last_click)`)
  const history = db.prepare(`
    SELECT day, clicks, last_click AS lastClick FROM daily_clicks
    WHERE url_id = ? ORDER BY day DESC`)

  return {
    create: (code, url, now) => insert.get(code, url, now),
    find: code => find.get(code),
    record: (id, now) => increment.run(id, now.slice(0, 10), now),
    history: id => history.all(id)
  }
}
