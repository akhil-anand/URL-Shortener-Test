/**
 * @typedef {{url: string, code?: string}} CreateUrl
 * @typedef {{code: string, url: string, createdAt: string}} Link
 * @typedef {{day: string, clicks: number}} DailyClicks
 * @typedef {Link & {totalClicks: number, lastClickedAt: string|null, daily: DailyClicks[]}} Analytics
 */
export {}
