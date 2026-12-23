export const SERVER_WAIT_MS = 8_000;

/** The server cannot be reached. Some pages show the message as it is. */
export class NoAnswerError extends Error {
  constructor() { super('Máy chủ chưa trả lời. Kiểm tra mạng rồi bấm lại nhé.'); }
}

/** Why a save failed, in Vietnamese: our own messages as they are, never the English text of Firebase. */
export const saveProblem = (error: unknown) => (error as { code?: string }).code ? 'Máy chủ không nhận. Thử lại sau nhé.' : (error as Error).message;

/**
 * The result of `work`, or a `NoAnswerError` when it takes longer than `ms`. The work itself goes on:
 * offline, a Firestore write waits for the server instead of failing, and is sent once the
 * connection returns while the page is open.
 */
export function within<T>(work: Promise<T>, ms = SERVER_WAIT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NoAnswerError()), ms);
  });
  const answer = work.catch((error) => { throw error?.code === 'unavailable' ? new NoAnswerError() : error; });
  return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}
