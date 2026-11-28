/**
 * Part of a problem message. Names in double quotes become code.
 */
export interface MessageSegment {
  /**
   * The part is a name from the message and is shown as code.
   */
  code: boolean

  /**
   * Text of the part.
   */
  text: string
}

/**
 * Splits a message so names in double quotes can be shown as code.
 *
 * @param message - Problem message.
 * @returns Plain and code parts in order.
 */
export function toSegments(message: string): MessageSegment[] {
  return message
    .split(/"(?<name>[^\n"]*)"/u)
    .map((text, index) => ({ code: index % 2 === 1, text }))
    .filter(segment => segment.text !== '')
}
