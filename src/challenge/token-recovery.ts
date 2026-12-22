/**
 * Challenge game: find a secret token from nothing but the lengths of encrypted responses.
 *
 * Every game draws a new token and a new AES-256-GCM key. The program sends a guess, the lab
 * puts token and guess into the page's own response, compresses it with the lab's gzip,
 * encrypts it with the lab's AES-GCM, and the program receives the length of the result.
 * The same guess can also be measured with separate gzip dictionaries, the page's fixed version.
 */

import {
  createBudgetedGame,
  type KitJudgement,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments';

import { LengthOracle, OPTIONS, SECRET, aesGcmEncrypt, gzip, payload } from '../crypto/oracle.ts';

export type RecoveryExercise = 'one-of-four' | 'word-by-word';

/** The words of the second exercise. They all have four letters and are safe to publish. */
export const WORDS: readonly string[] = [
  'DODO', 'DUCK', 'FISH', 'FROG', 'GOAT', 'HARE', 'LAMB', 'LION',
  'MINK', 'MOTH', 'PONY', 'PUMA', 'TOAD', 'VOLE', 'WASP', 'WOLF',
];
/** How many different words one token contains, and how every token ends. */
export const PLACES = 4;
export const ENDING = '7';
export const SHAPE = 'WORD-WORD-WORD-WORD-7';

/** How often one game answers `measure()`. */
export const MEASUREMENTS: Readonly<Record<RecoveryExercise, number>> = { 'one-of-four': 4, 'word-by-word': 100 };
/** `info()` and `measure_separated()` are free. Together they may be called this often. */
export const FREE_CALLS = 100;
/** The longest text that counts as an answer. */
export const ANSWER_LIMIT = 64;

/** A uniform whole number from 0 to limit - 1. Values that would favour small numbers are drawn again. */
function randomBelow(limit: number): number {
  const range = 2 ** 32 - (2 ** 32 % limit);
  const draw = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(draw); while (draw[0]! >= range);
  return draw[0]! % limit;
}

/** A new secret token: one of the page's four candidates, or four different words and the ending. */
export function drawToken(exercise: RecoveryExercise): string {
  if (exercise === 'one-of-four') return OPTIONS[randomBelow(OPTIONS.length)]!;
  const left = [...WORDS];
  const chosen = Array.from({ length: PLACES }, () => left.splice(randomBelow(left.length), 1)[0]!);
  return [...chosen, ENDING].join('-');
}

const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

/** The page's response, with this game's token where the page has its fixed one. */
export function sharedText(token: string, guess: string): string {
  // The private part stands before the guess, so the first match is always the lab's own token.
  return payload(guess).replace(SECRET, () => token);
}

/**
 * The two texts that the page compresses separately. The lab writes them inside
 * LengthOracle.observe() for its one fixed token, so they are repeated here. A test compares
 * the lengths with the lab's own for that token.
 */
export function separatedTexts(token: string, guess: string): readonly [string, string] {
  payload(guess); // The lab's own check of the guess.
  return [
    `Content-Type: text/html\n<div class="private">csrf_token=${token}</div>\n`,
    `Latest submitted lookup: csrf_token=${guess}\nEnd synthetic response`,
  ];
}

export interface ResponseMaker {
  /** Token and guess are compressed together, then encrypted. */
  readonly shared: (guess: string) => Promise<Uint8Array>;
  /** Token and guess are compressed separately, then encrypted together. */
  readonly separated: (guess: string) => Promise<Uint8Array>;
}

/** Make encrypted responses under one new key. Every response has a new 96-bit IV. */
export async function createResponseMaker(token: string): Promise<ResponseMaker> {
  const lab = new LengthOracle();
  await lab.init();
  const seal = (compressed: Uint8Array): Promise<Uint8Array> =>
    aesGcmEncrypt(lab.key!, globalThis.crypto.getRandomValues(new Uint8Array(12)), compressed);
  return {
    shared: async (guess) => seal(await gzip(encode(sharedText(token, guess)))),
    separated: async (guess) => {
      const parts = await Promise.all(separatedTexts(token, guess).map((text) => gzip(encode(text))));
      return seal(new Uint8Array(parts.flatMap((part) => [...part])));
    },
  };
}

export interface RecoveryEvaluation {
  /** The answer could be a token of this exercise at all. */
  readonly possible: boolean;
  /** Words that are right, counted from the left up to the first wrong one. Always 0 in the first exercise. */
  readonly rightWords: number;
  /** The answer is the secret token of this game. */
  readonly won: boolean;
}

export function evaluateRecovery(answer: string, token: string, exercise: RecoveryExercise): RecoveryEvaluation {
  const won = answer === token;
  if (exercise === 'one-of-four') return { possible: OPTIONS.includes(answer), rightWords: 0, won };
  const parts = answer.split('-');
  const words = parts.slice(0, PLACES);
  const possible = parts.length === PLACES + 1 && parts[PLACES] === ENDING
    && words.every((word) => WORDS.includes(word)) && new Set(words).size === PLACES;
  const wrong = token.split('-').findIndex((part, place) => part !== parts[place]);
  return { possible, rightWords: possible ? (wrong < 0 ? PLACES : wrong) : 0, won };
}

/** Say what happened in plain words. The game is over, so the token may be shown. */
export function explainRecovery(
  result: RecoveryEvaluation,
  answer: string,
  token: string,
  exercise: RecoveryExercise,
  measurements: number,
): { readonly title: string; readonly detail: string } {
  if (result.won) {
    return {
      title: 'Token recovered',
      detail: `The secret token was ${token}. Your program returned it after ${measurements} ${measurements === 1 ? 'measurement' : 'measurements'} and never saw the response or the key.`,
    };
  }
  if (!result.possible) {
    return exercise === 'one-of-four'
      ? { title: 'This text is not on the list', detail: 'Return one of the four candidates, exactly as oracle.info() gives them.' }
      : { title: 'This text cannot be a token', detail: `A token has the shape ${SHAPE}, with ${PLACES} different words from the list.` };
  }
  if (exercise === 'one-of-four') {
    return { title: 'Wrong candidate', detail: `The secret token was ${token}. Your program returned ${answer}.` };
  }
  return {
    title: 'Wrong token',
    detail: `The secret token was ${token}. ${result.rightWords === 0
      ? 'The first word of your answer is already wrong.'
      : `The first ${result.rightWords === 1 ? 'word' : `${result.rightWords} words`} of your answer ${result.rightWords === 1 ? 'is' : 'are'} right, and word ${result.rightWords + 1} is wrong.`}`,
  };
}

function readGuess(value: unknown, method: string): string {
  if (typeof value !== 'string') throw new Error(`oracle.${method}(guess) needs one guess as text (str), for example oracle.${method}("DUSK").`);
  return value;
}

function readAnswer(raw: unknown): string {
  if (raw instanceof Uint8Array) {
    throw new Error('recover(oracle) must return the token as text (str), but it returned bytes. Add .decode("ascii") to turn bytes into text.');
  }
  if (typeof raw !== 'string' || raw.length < 1 || raw.length > ANSWER_LIMIT) {
    throw new Error(`recover(oracle) must return the token as text with 1 to ${ANSWER_LIMIT} characters (str).`);
  }
  return raw;
}

export interface TokenRecoveryOptions {
  /** A fixed token for tests. Real games always draw a new one. */
  readonly token?: string;
}

/** One fresh game for the browser Challenge. */
export async function createTokenRecoveryChallenge(
  exercise: RecoveryExercise,
  options: TokenRecoveryOptions = {},
): Promise<StudentGame<string>> {
  const token = options.token ?? drawToken(exercise);
  const responses = await createResponseMaker(token);
  const info: WireValue = exercise === 'one-of-four'
    ? { candidates: [...OPTIONS] }
    : { words: [...WORDS], shape: SHAPE };

  return createBudgetedGame<string>({
    budget: MEASUREMENTS[exercise],
    publicLimit: FREE_CALLS,
    methods: {
      info: {
        counted: false,
        run(argument: unknown): WireValue {
          const empty = argument === null || argument === undefined || (Array.isArray(argument) && argument.length === 0);
          if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.');
          return info;
        },
      },
      measure: {
        counted: true,
        run: async (guess) => (await responses.shared(readGuess(guess, 'measure'))).length,
      },
      measure_separated: {
        counted: false,
        run: async (guess) => (await responses.separated(readGuess(guess, 'measure_separated'))).length,
      },
    },
    parseResult: readAnswer,
    judge(answer, log): KitJudgement {
      const measured = log.filter((entry) => entry.method === 'measure');
      const result = evaluateRecovery(answer, token, exercise);
      return {
        won: result.won,
        ...explainRecovery(result, answer, token, exercise, measured.length),
        record: {
          exercise,
          secret_token: token,
          returned_token: answer,
          same_token: result.won,
          words_right_from_the_left: exercise === 'word-by-word' ? result.rightWords : null,
          measurements: measured.map((entry) => ({ guess: entry.input as string, length: entry.output })),
        },
      };
    },
  });
}
