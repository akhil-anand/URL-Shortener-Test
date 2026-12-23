import { check } from '../../common/utils/check.js'

export function validateCode(code) {
  check(typeof code === 'string' && /^[A-Za-z0-9_-]{3,32}$/.test(code),
    'Code must contain 3-32 letters, digits, underscores or hyphens')
  return code
}

export function validateInput(body) {
  check(body && typeof body === 'object' && !Array.isArray(body)
    && Object.keys(body).every(key => ['url', 'code'].includes(key)), 'Expected url and optional code')
  const { url, code } = body
  check(typeof url === 'string' && url.length <= 2048 && /^https?:\/\//i.test(url)
    // eslint-disable-next-line no-control-regex -- Reject ASCII control characters before URL parsing.
    && !/[\s\\\x00-\x1f\x7f]/.test(url), 'Provide an absolute HTTP or HTTPS URL')
  const parsed = URL.parse(url)
  check(parsed && !parsed.username && !parsed.password && parsed.href.length <= 2048,
    'Invalid URL or embedded credentials')
  if (code !== undefined) validateCode(code)
  return { url: parsed.href, code }
}
