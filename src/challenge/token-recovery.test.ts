import { readFileSync } from 'node:fs';
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LengthOracle, OPTIONS, SECRET, aesGcmDecrypt } from '../crypto/oracle.ts';
import {
  ANSWER_LIMIT,
  ENDING,
  FREE_CALLS,
  MEASUREMENTS,
  PLACES,
  SHAPE,
  WORDS,
  createResponseMaker,
  createTokenRecoveryChallenge,
  drawToken,
  evaluateRecovery,
  explainRecovery,
  separatedTexts,
  sharedText,
  type RecoveryExercise,
} from './token-recovery.ts';

/** Made with GNU gzip and the Python package cryptography, not with this lab's code. */
const fixture = JSON.parse(
  readFileSync(new URL('../../python/fixtures/token-recovery.json', import.meta.url), 'utf8'),
) as {
  length_tolerance: number;
  record: Record<'token' | 'guess' | 'key' | 'iv' | 'shared_text' | 'shared_gzip' | 'shared_ciphertext' | 'separated_ciphertext', string>
    & Record<'separated_texts' | 'separated_gzip', [string, string]>;
  lengths: {
    exercise: RecoveryExercise; token: string; guesses: string[]; right_guess: string;
    shared_lengths: number[]; separated_lengths: number[];
  }[];
};

const EXERCISES: readonly RecoveryExercise[] = ['one-of-four', 'word-by-word'];
const TOKEN = 'WASP-LION-DUCK-MOTH-7';

const fromHex = (text: string): Uint8Array => Uint8Array.from(text.match(/../g)!, (byte) => Number.parseInt(byte, 16));
const gunzip = async (data: Uint8Array): Promise<string> =>
  new Response(new Blob([new Uint8Array(data)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

type Method = 'measure' | 'measure_separated';
const ask = async (game: StudentGame<string>, method: Method, guess: string): Promise<number> =>
  await game.oracles[method]!(guess) as number;

/** The attack: extend the known part by the guess with the shortest result. `pick` and `method` make the controls. */
async function attack(
  game: StudentGame<string>, exercise: RecoveryExercise, method: Method = 'measure', pick = Math.min,
): Promise<string> {
  const best = async (guesses: readonly string[]): Promise<string> => {
    const lengths: number[] = [];
    for (const guess of guesses) lengths.push(await ask(game, method, guess));
    return guesses[lengths.indexOf(pick(...lengths))]!;
  };
  if (exercise === 'one-of-four') return best(OPTIONS);
  let found = '';
  for (let place = 0; place < PLACES; place += 1) {
    found = await best(WORDS.filter((word) => !found.includes(word)).map((word) => `${found}${word}-`));
  }
  return found + ENDING;
}

afterEach(() => vi.restoreAllMocks());

describe('token recovery Challenge', () => {
  it('pins the limits, the word list and the values that info() discloses', async () => {
    expect(MEASUREMENTS).toEqual({ 'one-of-four': 4, 'word-by-word': 100 });
    expect([FREE_CALLS, ANSWER_LIMIT, PLACES, ENDING, SHAPE]).toEqual([100, 64, 4, '7', 'WORD-WORD-WORD-WORD-7']);
    expect(WORDS.join(' ')).toBe('DODO DUCK FISH FROG GOAT HARE LAMB LION MINK MOTH PONY PUMA TOAD VOLE WASP WOLF');
    expect(new Set(OPTIONS.map((option) => option.length))).toEqual(new Set([10]));
    const four = await createTokenRecoveryChallenge('one-of-four', { token: OPTIONS[2]! });
    expect(await four.oracles.info!(null)).toEqual({ candidates: OPTIONS });
    const words = await createTokenRecoveryChallenge('word-by-word', { token: TOKEN });
    expect(await words.oracles.info!([])).toEqual({ words: WORDS, shape: SHAPE });
  });

  it('agrees with the texts, streams and lengths that GNU gzip and an independent AES-GCM made', async () => {
    const { record } = fixture;
    expect(sharedText(record.token, record.guess)).toBe(record.shared_text);
    expect(separatedTexts(record.token, record.guess)).toEqual(record.separated_texts);
    const key = await crypto.subtle.importKey('raw', new Uint8Array(fromHex(record.key)), 'AES-GCM', false, ['decrypt']);
    const open = (sealed: string): Promise<Uint8Array> => aesGcmDecrypt(key, fromHex(record.iv), fromHex(sealed));
    expect(await open(record.shared_ciphertext)).toEqual(fromHex(record.shared_gzip));
    expect(await open(record.separated_ciphertext)).toEqual(fromHex(record.separated_gzip.join('')));
    expect(await gunzip(fromHex(record.shared_gzip))).toBe(record.shared_text);
    for (const part of [0, 1] as const) {
      expect(await gunzip(fromHex(record.separated_gzip[part]))).toBe(record.separated_texts[part]);
    }

    for (const row of fixture.lengths) {
      const maker = await createResponseMaker(row.token);
      const shared = await Promise.all(row.guesses.map(async (guess) => (await maker.shared(guess)).length));
      const separated = await Promise.all(row.guesses.map(async (guess) => (await maker.separated(guess)).length));
      const shortest = Math.min(...shared);
      expect(row.guesses.filter((_, index) => shared[index] === shortest)).toEqual([row.right_guess]);
      expect(new Set(separated).size).toBe(1);
      for (const [index, expected] of row.shared_lengths.entries()) {
        expect(Math.abs(shared[index]! - expected)).toBeLessThanOrEqual(fixture.length_tolerance);
      }
      expect(Math.abs(separated[0]! - row.separated_lengths[0]!)).toBeLessThanOrEqual(fixture.length_tolerance);
    }
  });

  it('measures the same lengths as the workbench on the page for the page’s own token', async () => {
    const lab = new LengthOracle();
    await lab.init();
    const game = await createTokenRecoveryChallenge('word-by-word', { token: SECRET });
    for (const guess of [...OPTIONS, 'DUSK-', 'A', 'AAAAAAAAAAAAAAAAAAAAAAAA', 'QZJV-0123456789-DUSK-FOX']) {
      expect(await ask(game, 'measure', guess)).toBe((await lab.observe(guess, 'together')).ciphertextBytes);
      expect(await ask(game, 'measure_separated', guess)).toBe((await lab.observe(guess, 'separated')).ciphertextBytes);
    }
  });

  it('is won by the attack in fresh games and never without its key idea', async () => {
    for (const exercise of EXERCISES) {
      for (let trial = 0; trial < 4; trial += 1) {
        const game = await createTokenRecoveryChallenge(exercise);
        const outcome = await game.finish(game.parseResult(await attack(game, exercise)));
        expect(outcome).toMatchObject({ won: true, title: 'Token recovered' });
      }
    }
    // Choosing the longest result always misses, because the secret token has the shortest one.
    for (const token of OPTIONS) {
      const game = await createTokenRecoveryChallenge('one-of-four', { token });
      expect(await game.finish(await attack(game, 'one-of-four', 'measure', Math.max))).toMatchObject({ won: false, title: 'Wrong candidate' });
    }
  });

  it('gives every guess the same length when the dictionaries are separate, whatever the token is', async () => {
    for (const [exercise, tokens, first] of [
      ['one-of-four', OPTIONS, OPTIONS[0]!],
      ['word-by-word', [TOKEN, 'PUMA-HARE-TOAD-VOLE-7', 'DODO-DUCK-FISH-FROG-7'], 'DODO-DUCK-FISH-FROG-7'],
    ] as const) {
      const transcripts = new Set<string>();
      for (const token of tokens) {
        const game = await createTokenRecoveryChallenge(exercise, { token });
        const answer = await attack(game, exercise, 'measure_separated');
        const outcome = await game.finish(answer);
        // All lengths tie, so the program always returns its first choice. It wins only when that is the token.
        expect(answer).toBe(first);
        expect(outcome.won).toBe(token === first);
        transcripts.add(outcome.queries.map((query) => query.output).join());
      }
      expect(transcripts.size).toBe(1);
    }
  });

  it('draws a new token, a new key and a new IV, and reaches every token', async () => {
    const draws = Array.from({ length: 600 }, () => drawToken('word-by-word').split('-'));
    for (const words of draws) {
      expect(words).toHaveLength(PLACES + 1);
      expect(words[PLACES]).toBe(ENDING);
      expect(new Set(words).size).toBe(PLACES + 1);
    }
    // Missing one word in one place has a chance of at most 64 · (15/16)^600, less than 1 in 10^15.
    for (let place = 0; place < PLACES; place += 1) {
      expect(new Set(draws.map((words) => words[place]))).toEqual(new Set(WORDS));
    }
    expect(new Set(Array.from({ length: 200 }, () => drawToken('one-of-four')))).toEqual(new Set(OPTIONS));

    const generate = vi.spyOn(crypto.subtle, 'generateKey');
    const encrypt = vi.spyOn(crypto.subtle, 'encrypt');
    for (let trial = 0; trial < 2; trial += 1) {
      const game = await createTokenRecoveryChallenge('word-by-word', { token: TOKEN });
      await ask(game, 'measure', 'DUSK');
      await ask(game, 'measure', 'DUSK');
      await ask(game, 'measure_separated', 'DUSK');
    }
    expect(generate).toHaveBeenCalledTimes(2);
    const calls = encrypt.mock.calls.map(([algorithm, key]) => ({ ...(algorithm as AesGcmParams), key }));
    expect(new Set(calls.map((call) => call.key)).size).toBe(2);
    expect(new Set(calls.map((call) => String(call.iv))).size).toBe(6);
    expect(calls.every((call) => call.iv.byteLength === 12 && call.tagLength === 128)).toBe(true);
    expect(calls.every((call) => (call.key.algorithm as AesKeyAlgorithm).length === 256)).toBe(true);
  });

  it('draws again instead of favouring the first words', () => {
    // 2^32 is one more than a multiple of 15, so 0xffffffff must be thrown away for the second word.
    // The next value, 5, picks the sixth of the 15 words that are left: LAMB.
    const values = [0, 0xffff_ffff, 5, 0, 0];
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as unknown as Uint32Array)[0] = values.shift()!;
      return array;
    });
    expect(drawToken('word-by-word')).toBe('DODO-LAMB-DUCK-FISH-7');
    expect(values).toEqual([]);
  });

  it('wins only with the exact token of this game', () => {
    for (const token of OPTIONS) {
      for (const answer of [...OPTIONS, token.toLowerCase(), ` ${token}`, `${token}\n`, token.slice(0, -1), 'not found']) {
        expect(evaluateRecovery(answer, token, 'one-of-four')).toEqual({
          possible: (OPTIONS as string[]).includes(answer), rightWords: 0, won: answer === token,
        });
      }
    }
    const rows: [string, boolean, number, boolean][] = [
      [TOKEN, true, 4, true],
      ['WASP-LION-DUCK-WOLF-7', true, 3, false],
      ['WASP-LION-MOTH-DUCK-7', true, 2, false],
      ['WASP-DUCK-LION-MOTH-7', true, 1, false],
      ['MOTH-LION-DUCK-WASP-7', true, 0, false],
      ['WASP-LION-DUCK-MOTH-8', false, 0, false],
      ['WASP-LION-DUCK-MOTH-', false, 0, false],
      ['WASP-LION-DUCK-MOTH', false, 0, false],
      ['WASP-LION-DUCK-MOTH-7-7', false, 0, false],
      ['WASP-LION-DUCK-DUCK-7', false, 0, false],
      ['WASP-LION-DUCK-BIRD-7', false, 0, false],
      ['wasp-lion-duck-moth-7', false, 0, false],
      ['WASP', false, 0, false],
    ];
    for (const [answer, possible, rightWords, won] of rows) {
      expect(evaluateRecovery(answer, TOKEN, 'word-by-word'), answer).toEqual({ possible, rightWords, won });
    }
  });

  it('explains every result in plain words', () => {
    const explain = (answer: string, token: string, exercise: RecoveryExercise, measurements = 4): string => {
      const { title, detail } = explainRecovery(evaluateRecovery(answer, token, exercise), answer, token, exercise, measurements);
      return `${title}: ${detail}`;
    };
    expect(explain(SECRET, SECRET, 'one-of-four')).toBe('Token recovered: The secret token was DUSK-FOX-7. Your program returned it after 4 measurements and never saw the response or the key.');
    expect(explain(TOKEN, TOKEN, 'word-by-word', 1)).toContain('returned it after 1 measurement and');
    expect(explain(TOKEN, TOKEN, 'word-by-word', 0)).toContain('returned it after 0 measurements and');
    expect(explain('not found', SECRET, 'one-of-four')).toContain('This text is not on the list: Return one of the four candidates');
    expect(explain('DUSK-CAT-7', SECRET, 'one-of-four')).toBe('Wrong candidate: The secret token was DUSK-FOX-7. Your program returned DUSK-CAT-7.');
    expect(explain('not found', TOKEN, 'word-by-word')).toBe('This text cannot be a token: A token has the shape WORD-WORD-WORD-WORD-7, with 4 different words from the list.');
    expect(explain('MOTH-LION-DUCK-WASP-7', TOKEN, 'word-by-word')).toContain('Wrong token: The secret token was WASP-LION-DUCK-MOTH-7. The first word of your answer is already wrong.');
    expect(explain('WASP-DUCK-LION-MOTH-7', TOKEN, 'word-by-word')).toContain('The first word of your answer is right, and word 2 is wrong.');
    expect(explain('WASP-LION-DUCK-WOLF-7', TOKEN, 'word-by-word')).toContain('The first 3 words of your answer are right, and word 4 is wrong.');
  });

  it('stops the game on a wrong guess, a wrong return type or an argument to info()', async () => {
    const fresh = (): Promise<StudentGame<string>> => createTokenRecoveryChallenge('one-of-four', { token: SECRET });
    for (const method of ['measure', 'measure_separated'] as const) {
      for (const wrong of [null, 7, [], ['DUSK', 'FOX'], new Uint8Array([68, 85]), { guess: 'DUSK' }]) {
        const game = await fresh();
        await expect(game.oracles[method]!(wrong as never)).rejects.toThrow(`oracle.${method}(guess) needs one guess as text`);
        await expect(game.oracles.info!(null)).rejects.toThrow(/ended/);
      }
      for (const wrong of ['', 'dusk', 'DUSK FOX', 'DUSK\n', 'csrf_token=DUSK', 'A'.repeat(25)]) {
        await expect((await fresh()).oracles[method]!(wrong)).rejects.toThrow(/Use 1–24 uppercase A–Z, digits or hyphen/);
      }
    }
    await expect((await fresh()).oracles.info!('please')).rejects.toThrow(/nothing between the parentheses/);

    const game = await fresh();
    expect(game.parseResult('x'.repeat(ANSWER_LIMIT))).toHaveLength(ANSWER_LIMIT);
    expect(() => game.parseResult(new TextEncoder().encode(SECRET))).toThrow(/returned bytes.*decode\("ascii"\)/);
    for (const wrong of ['', 'x'.repeat(ANSWER_LIMIT + 1), 7, true, null, [SECRET]]) {
      expect(() => game.parseResult(wrong)).toThrow(/text with 1 to 64 characters/);
    }
  });

  it('allows exactly the stated number of measurements and free calls', async () => {
    for (const exercise of EXERCISES) {
      const game = await createTokenRecoveryChallenge(exercise);
      for (let call = 0; call < MEASUREMENTS[exercise]; call += 1) await ask(game, 'measure', 'DUSK');
      await expect(ask(game, 'measure', 'DUSK')).rejects.toThrow(`allows ${MEASUREMENTS[exercise]} oracle calls`);

      const free = await createTokenRecoveryChallenge(exercise);
      await free.oracles.info!(null);
      for (let call = 1; call < FREE_CALLS; call += 1) await ask(free, 'measure_separated', 'DUSK');
      // The free calls used up no measurement.
      await ask(free, 'measure', 'DUSK');
      await expect(ask(free, 'measure_separated', 'DUSK')).rejects.toThrow(/at most 100 calls/);
    }
  });

  it('records the token, the answer and every counted measurement after the game', async () => {
    const game = await createTokenRecoveryChallenge('word-by-word', { token: TOKEN });
    const length = await ask(game, 'measure', 'WASP-');
    await ask(game, 'measure_separated', 'WASP-');
    const outcome = await game.finish('WASP-LION-DUCK-WOLF-7');
    expect(outcome.record).toEqual({
      exercise: 'word-by-word',
      secret_token: TOKEN,
      returned_token: 'WASP-LION-DUCK-WOLF-7',
      same_token: false,
      words_right_from_the_left: 3,
      measurements: [{ guess: 'WASP-', length }],
    });
    const four = await createTokenRecoveryChallenge('one-of-four', { token: SECRET });
    await ask(four, 'measure', 'DUSK-CAT-7');
    await ask(four, 'measure_separated', 'DUSK-CAT-7');
    const won = await four.finish(SECRET);
    // The free call is not one of the measurements that the message counts.
    expect(won.detail).toContain('returned it after 1 measurement and');
    expect(won.record).toMatchObject({
      exercise: 'one-of-four', same_token: true, words_right_from_the_left: null, measurements: [{ guess: 'DUSK-CAT-7' }],
    });
  });
});
