// Only these mean the refresh token itself is no longer good; 429, 5xx and the rest are temporary.
const REJECTED_STATUSES = new Set([400, 401, 403])

const isRefreshRejected = (status: number): boolean => REJECTED_STATUSES.has(status)

export default isRefreshRejected
