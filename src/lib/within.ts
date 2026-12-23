export const SERVER_WAIT_MS = 8_000;

/**
 * The result of `work`, or a rejection when it takes longer than `ms`. The work itself goes on:
 * offline, a Firestore write waits for the server instead of failing, and is sent once the
 * connection returns while the page is open.
 */
export function within<T>(work: Promise<T>, ms = SERVER_WAIT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer within ${ms} ms`)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}
