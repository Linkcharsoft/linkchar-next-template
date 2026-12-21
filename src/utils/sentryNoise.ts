import type { Event, getDefaultIntegrations, StackFrame } from '@sentry/nextjs'

type Integration = ReturnType<typeof getDefaultIntegrations>[number]

// Type-only imports on purpose: next.config.ts reads the key from here at build time.
export const SENTRY_APPLICATION_KEY = 'linkchar-next-template'

// Tested against the message, the value and `type: value`, with no stack check: keep each one anchored.
export const CLIENT_IGNORE_ERRORS: RegExp[] = [
  // Android WebView bridges that the host app (SnapTube, Facebook, Instagram) tears down mid-call.
  /^Error invoking [^:]+: (?:Java bridge method invocation error|Java object is gone|Java exception was raised during method invocation|Unknown Java object ID|RenderFrame has been deleted|Java bridge method can't be invoked (?:as a constructor|on a non-injected object))$/,
  // Bridge scripts that iOS in-app browsers inject at line 1 of the document.
  /^(?:undefined|null) is not an object \(evaluating 'window\.webkit\.messageHandlers/,
  /^null is not an object \(evaluating '[\w$]{1,2}\.contentWindow\.postMessage'\)$/,
  // Globals of alternative browsers and in-app WebViews: Chromium and WebKit wordings.
  /^(?:Can't find variable: (?:xbrowser|swbrowser|zaloJSV2|__BrowserJSBridgeObj|WebViewJavascriptBridge|instantSearchSDKJSBridgeClearHighlight|__firefox__|vivoNewsDetailPage|getPercent)|(?:xbrowser|swbrowser|zaloJSV2|__BrowserJSBridgeObj|WebViewJavascriptBridge|instantSearchSDKJSBridgeClearHighlight|__firefox__|vivoNewsDetailPage|getPercent) is not defined)$/,
  /^(?:xbrowser|swbrowser)\.[\w$.]+ is not a function\b/,
  /^CG\.fill\(\.\.\.\)\.then is not a function$/,
  // The SDK's wording for a rejection with a DOM Event (a blocked third-party loader) or with no reason.
  /^Event `Event` \(type=error\) captured as promise rejection$/,
  /^Non-Error promise rejection captured with value: (?:undefined|null)$/,
  // Older browsers' wording; the SDK defaults only cover the current one.
  /^ResizeObserver loop limit exceeded$/,
  // Version skew: a tab still running the previous deploy.
  /^ChunkLoadError: /,
  /^Failed to load chunk \S+/,
  /^Module \S+ was instantiated .+, but the module factory is not available\b/,
  /^UnrecognizedActionError: /,
  /^Server Action "[^"]*" was not found on the server\b/,
  /^(?:Failed to fetch dynamically imported module|error loading dynamically imported module): /,
  /^Importing a module script failed\.$/,
  // Session Replay is lazy-loaded from Sentry's CDN, which ad blockers block.
  /^Error when loading integration: \w+$/
]

// denyUrls sees the top frame's original URL: it runs before @sentry/nextjs rewrites origins to app://.
export const CLIENT_DENY_URLS: RegExp[] = [
  /^(?:chrome|moz|ms-browser|safari(?:-web)?)-extension:\/\//i,
  /^chrome:\/\//i,
  /^webkit-masked-url:/i,
  /^iabjs:/i
]

// Bots and stale clients. Left out on purpose: `Invalid Server Actions request.`, body limits and URIError.
export const SERVER_IGNORE_ERRORS: RegExp[] = [
  /^TypeError: Failed to parse body as FormData\.$/,
  /^Invariant: Expected RSC response, got text\/plain\. This is a bug in Next\.js\.$/,
  /^Failed to find Server Action "[^"]*"\. This request might be from an older or newer deployment\./,
  /^The Server Reference ID did not match the expected format\./
]

// Deno (`ext:core/…`), Puppeteer (`pptr:evaluate`) and local files: no real visitor runs the site from there.
const BOT_FRAME = /^(?:ext:|file:\/\/|pptr:)/

// The SDK appends the request's host to these three browser messages since 9.9.0.
const FETCH_FAILURE = /^(?:Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.) \(([^\s()]+)\)$/

const framesOf = (event: Event): StackFrame[] =>
  event.exception?.values?.flatMap(exception => exception.stacktrace?.frames ?? []) ?? []

const isBotFrame = (frame: StackFrame) =>
  BOT_FRAME.test(frame.filename ?? '') || (frame.function ?? '').includes('pptr:')

const hostOf = (url?: string) => {
  try { return url ? new URL(url).host.toLowerCase() : undefined } catch { return undefined }
}

const failedFetchHost = (event: Event) => {
  const exceptions = event.exception?.values ?? []
  return exceptions.at(-1)?.value?.match(FETCH_FAILURE)?.[1]?.toLowerCase()
}

// A failed fetch to the page's host or to one of `ownUrls` is reported; to any other host it is dropped.
export const noiseFilterIntegration = (ownUrls: (string | undefined)[]): Integration => ({
  name: 'NoiseFilter',
  processEvent (event) {
    if (event.type) return event
    if (framesOf(event).some(frame => isBotFrame(frame))) return null

    const host = failedFetchHost(event)
    if (!host) return event
    const ownHosts = new Set([globalThis.location?.host?.toLowerCase(), ...ownUrls.map(url => hostOf(url))])
    return ownHosts.has(host) ? event : null
  }
})
