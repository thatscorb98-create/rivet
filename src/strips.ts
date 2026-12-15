/**
 * His thought, one line, from the same file the page already reads.
 *
 * There are no meters on the page. His energy and the five feelings stay in his
 * file as background numbers, and the page shows only what he is doing now, his
 * bulletin and what he made. The count of his acts was noise in the corner of the
 * strip, so it is gone too.
 *
 * Nothing here is invented, and nothing here is a second request for his file:
 * the yard already asks for `state/creature.json`, so this module reads the
 * answers the page already gets and passes the newest thought to the strip.
 */

import { sayThought } from './thought-strip'

/** the places the page asks for his file: the yard, and the live card */
const STATE_LOOKS_LIKE = /creature\.json|(?:^|[?&])state=/

type Live = {
  thought?: string
}

/** Every value here comes from the file he really wrote. A gap stays a gap. */
function paint(_file: Live): void {
  // The top line is the act the block is playing, set by the yard every second
  // (enclosure.ts). A thought from his file is never put up there: it could be
  // minutes old and read as if it were happening now.
  void sayThought
}

/*
 * The page already asks for his file, more than once. Rather than ask a third
 * time, this module watches the answers that come back and reads the one that
 * looks like his state. A response is never used up by the watch: it is cloned
 * first, so the yard still gets its own copy.
 */
const fetchBefore = window.fetch.bind(window)
window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const res = await fetchBefore(input, init)
  try {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (res.ok && STATE_LOOKS_LIKE.test(url)) {
      void res
        .clone()
        .json()
        .then((file: Live) => {
          if (file && typeof file === 'object') paint(file)
        })
        .catch(() => undefined)
    }
  } catch {
    // a strip is not worth breaking a fetch for
  }
  return res
}
