import { Data, Effect, Schedule, Schema } from "effect";

export class FetchError extends Data.TaggedError("FetchError")<{
  endpoint: string;
  transient: boolean;
  cause: unknown;
}> {}

class Rejected extends Error {}

export const isTransient = (error: { _tag: string; transient?: boolean }) =>
  error._tag === "TimeoutError" || (error._tag === "FetchError" && error.transient === true);

export const fetchJson = <A>(url: string, schema: Schema.Decoder<A>, init?: RequestInit) =>
  Effect.tryPromise({
    try: async (signal) => {
      const res = await fetch(url, { ...init, signal });
      if (!res.ok) {
        throw new (res.status < 500 ? Rejected : Error)(`Responded ${res.status}`);
      }
      return res.json();
    },
    catch: (cause) =>
      new FetchError({
        endpoint: url.split("?")[0]!,
        transient: !(cause instanceof Rejected),
        cause,
      }),
  }).pipe(
    Effect.timeout("5 seconds"),
    Effect.retry({ schedule: Schedule.spaced("300 millis"), times: 2, while: isTransient }),
    Effect.flatMap(Schema.decodeUnknownEffect(schema)),
  );

export const orElse =
  <B>(label: string, fallback: B) =>
  <A, E>(effect: Effect.Effect<A, E>): Effect.Effect<A | B> =>
    effect.pipe(
      Effect.catch((error) =>
        Effect.logWarning(`${label} unavailable`, error).pipe(Effect.as(fallback)),
      ),
    );
