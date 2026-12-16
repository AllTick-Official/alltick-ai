import { output, ValidationError } from '@alltick/core'
export const annotations = (openWorldHint = false) => ({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint,
})
export async function result(fn: () => unknown) {
  try {
    const text = output(await fn())
    const value = JSON.parse(text)
    return {
      content: [{ type: 'text' as const, text }],
      structuredContent: Array.isArray(value) ? { results: value } : value,
      isError: Boolean(
        value.error || value.live?.error || value.results?.every((row: { error?: unknown }) => row.error),
      ),
    }
  } catch (err) {
    return {
      content: [
        {
          type: 'text' as const,
          text: err instanceof ValidationError ? err.message : 'Invalid symbol or request parameters.',
        },
      ],
      isError: true,
    }
  }
}
