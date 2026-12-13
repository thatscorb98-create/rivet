/**
 * Take credentials out of a model request or reply before it is written to his
 * file.
 *
 * The page shows the real request and the real answer, so the words are kept
 * whole. A key is not a word: it is replaced with `[key]`, and the name of the
 * thing it belonged to stays, so a reader can see that a key was there and what
 * it was for. Only the shapes a key takes are touched: a line of ordinary prose
 * comes back exactly as it went in.
 */

/** A provider key: `sk-...`, `nvapi-...`, the usual starts. */
const PROVIDER = /\b(?:sk|pk|rk|nvapi|anthropic|xai)-[A-Za-z0-9_-]{8,}/g
/** A GitHub token. */
const GITHUB = /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}/g
const GITHUB_FINE = /\bgithub_pat_[A-Za-z0-9_]{16,}/g
/** `Bearer <token>` in a header a prompt shows back. */
const BEARER = /\b(Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi
/** `api_key=...`, `token: ...`, and the other names a key goes under. */
const NAMED = /\b(api[_-]?key|access[_-]?token|token|secret|password|key)\s*[:=]\s*["']?[A-Za-z0-9._~+/=-]{12,}["']?/gi

export function redact(text: string): string {
  if (!text) return ''
  return text
    .replace(PROVIDER, '[key]')
    .replace(GITHUB, '[key]')
    .replace(GITHUB_FINE, '[key]')
    .replace(BEARER, '$1 [key]')
    .replace(NAMED, '$1=[key]')
}
