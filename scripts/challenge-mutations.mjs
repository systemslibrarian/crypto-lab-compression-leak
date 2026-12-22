/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/token-recovery.ts';
export const testFile = 'src/challenge/token-recovery.test.ts';

const contract = 'pins the limits, the word list and the values that info() discloses';
const outside = 'agrees with the texts, streams and lengths that GNU gzip and an independent AES-GCM made';
const page = 'measures the same lengths as the workbench on the page for the page’s own token';
const fresh = 'is won by the attack in fresh games and never without its key idea';
const fixed = 'gives every guess the same length when the dictionaries are separate, whatever the token is';
const random = 'draws a new token, a new key and a new IV, and reaches every token';
const uniform = 'draws again instead of favouring the first words';
const decides = 'wins only with the exact token of this game';
const words = 'explains every result in plain words';
const errors = 'stops the game on a wrong guess, a wrong return type or an argument to info()';
const limits = 'allows exactly the stated number of measurements and free calls';
const record = 'records the token, the answer and every counted measurement after the game';

export const mutations = [
  // The win condition.
  { name: 'every answer wins', owner: decides,
    before: 'const won = answer === token;', after: 'const won = answer.length > 0;' },
  { name: 'capital letters do not matter', owner: decides,
    before: 'const won = answer === token;', after: 'const won = answer.toUpperCase() === token;' },
  { name: 'spaces around the token are ignored', owner: decides,
    before: 'const won = answer === token;', after: 'const won = answer.trim() === token;' },
  { name: 'the start of a token is enough', owner: decides,
    before: 'const won = answer === token;', after: 'const won = token.startsWith(answer);' },
  { name: 'the words may stand in any order', owner: decides,
    before: 'const won = answer === token;', after: "const won = answer.split('-').sort().join() === token.split('-').sort().join();" },
  { name: 'the result is not passed on', owner: fresh,
    before: 'won: result.won,', after: 'won: true,' },
  { name: 'the answer is judged as the other exercise', owner: record,
    before: 'const result = evaluateRecovery(answer, token, exercise);', after: "const result = evaluateRecovery(answer, token, 'one-of-four');" },

  // Which answers could be a token, and how many words are right.
  { name: 'every text is on the list of candidates', owner: decides,
    before: 'possible: OPTIONS.includes(answer)', after: 'possible: true' },
  { name: 'the number of parts is not checked', owner: decides,
    before: 'parts.length === PLACES + 1 && parts[PLACES]', after: 'parts[PLACES]' },
  { name: 'the ending is not checked', owner: decides,
    before: ' && parts[PLACES] === ENDING', after: '' },
  { name: 'words outside the list are possible', owner: decides,
    before: 'words.every((word) => WORDS.includes(word)) && ', after: '' },
  { name: 'a word may be used twice', owner: decides,
    before: ' && new Set(words).size === PLACES;', after: ';' },
  { name: 'right words are counted in impossible answers', owner: decides,
    before: 'rightWords: possible ? (wrong < 0 ? PLACES : wrong) : 0', after: 'rightWords: wrong < 0 ? PLACES : wrong' },
  { name: 'a complete match counts as no right words', owner: decides,
    before: '(wrong < 0 ? PLACES : wrong)', after: 'Math.max(wrong, 0)' },

  // The two versions of the response.
  { name: 'the response keeps the token of the page', owner: outside,
    before: '.replace(SECRET, () => token)', after: '' },
  { name: 'every copy of the page’s token is replaced, also in the guess', owner: page,
    before: 'payload(guess).replace(SECRET, () => token)', after: 'payload(guess.replace(SECRET, "A")).replace(SECRET, () => token)' },
  { name: 'measure() uses separate dictionaries', owner: fresh,
    before: '(await responses.shared(readGuess', after: '(await responses.separated(readGuess' },
  { name: 'measure_separated() compresses token and guess together', owner: fixed,
    before: '(await responses.separated(readGuess', after: '(await responses.shared(readGuess' },
  { name: 'the two texts share one dictionary', owner: fixed,
    before: 'separatedTexts(token, guess).map((text) =>', after: "[separatedTexts(token, guess).join('')].map((text) =>" },
  { name: 'the private text has another beginning', owner: outside,
    before: '`Content-Type: text/html\\n<div', after: '`Content-Type: text/html\\n\\n<div' },
  { name: 'the public text has another ending', owner: outside,
    before: 'csrf_token=${guess}\\nEnd synthetic response`', after: 'csrf_token=${guess}\\n`' },
  { name: 'the length leaves out the authentication tag', owner: page,
    before: "run: async (guess) => (await responses.shared(readGuess(guess, 'measure'))).length,",
    after: "run: async (guess) => (await responses.shared(readGuess(guess, 'measure'))).length - 16," },
  { name: 'the length of the fixed version leaves out the authentication tag', owner: page,
    before: "(await responses.separated(readGuess(guess, 'measure_separated'))).length,", after: "(await responses.separated(readGuess(guess, 'measure_separated'))).length - 16," },
  { name: 'the guess is not checked in the fixed version', owner: errors,
    before: '  payload(guess); // The lab', after: '  // The lab' },

  // Fresh randomness.
  { name: 'every first-exercise game has the same token', owner: random,
    before: 'return OPTIONS[randomBelow(OPTIONS.length)]!;', after: 'return OPTIONS[0]!;' },
  { name: 'the last word is never drawn first', owner: random,
    before: 'left.splice(randomBelow(left.length), 1)', after: 'left.splice(randomBelow(left.length - 1), 1)' },
  { name: 'a word can be drawn twice', owner: random,
    before: 'left.splice(randomBelow(left.length), 1)[0]!', after: 'left[randomBelow(left.length)]!' },
  { name: 'values that favour the first words are kept', owner: uniform,
    before: 'while (draw[0]! >= range);', after: 'while (false);' },
  { name: 'every game uses the same key', owner: random,
    before: '  await lab.init();', after: '  lab.key = await (globalThis.sharedKey ??= lab.init().then(() => lab.key));' },
  { name: 'every response uses the same IV', owner: random,
    before: 'globalThis.crypto.getRandomValues(new Uint8Array(12))', after: 'new Uint8Array(12)' },

  // The limits and what the program is told.
  { name: 'the first exercise allows five measurements', owner: contract,
    before: "'one-of-four': 4,", after: "'one-of-four': 5," },
  { name: 'the second exercise allows 1,000 measurements', owner: contract,
    before: "'word-by-word': 100 }", after: "'word-by-word': 1_000 }" },
  { name: 'free calls are not limited to 100', owner: contract,
    before: 'export const FREE_CALLS = 100;', after: 'export const FREE_CALLS = 1_000;' },
  { name: 'an answer may be very long', owner: contract,
    before: 'export const ANSWER_LIMIT = 64;', after: 'export const ANSWER_LIMIT = 6_400;' },
  { name: 'the budget is one measurement larger', owner: limits,
    before: 'budget: MEASUREMENTS[exercise],', after: 'budget: MEASUREMENTS[exercise] + 1,' },
  { name: 'the free calls have no limit of their own', owner: limits,
    before: 'publicLimit: FREE_CALLS,', after: 'publicLimit: 1_000,' },
  { name: 'measure() is free', owner: limits,
    before: "counted: true,\n        run: async (guess) => (await responses.shared", after: "counted: false,\n        run: async (guess) => (await responses.shared" },
  { name: 'measure_separated() uses up a measurement', owner: limits,
    before: "counted: false,\n        run: async (guess) => (await responses.separated", after: "counted: true,\n        run: async (guess) => (await responses.separated" },
  { name: 'info() discloses the token instead of the list', owner: contract,
    before: '{ candidates: [...OPTIONS] }', after: '{ candidates: [token] }' },
  { name: 'info() discloses the token in the second exercise', owner: contract,
    before: '{ words: [...WORDS], shape: SHAPE }', after: '{ words: [...WORDS], shape: token }' },

  // Parsing.
  { name: 'info() ignores an argument', owner: errors,
    before: "if (!empty) throw new Error(", after: "if (!empty && false) throw new Error(" },
  { name: 'a guess is turned into text', owner: errors,
    before: "if (typeof value !== 'string') throw new Error(`oracle.", after: "if (typeof value !== 'string') return String(value); if (false) throw new Error(`oracle." },
  { name: 'a bytes answer gets the general message', owner: errors,
    before: 'if (raw instanceof Uint8Array) {', after: 'if (false) {' },
  { name: 'an empty answer is judged', owner: errors,
    before: 'raw.length < 1 || ', after: '' },
  { name: 'a long answer is judged', owner: errors,
    before: ' || raw.length > ANSWER_LIMIT', after: '' },
  { name: 'a long answer needs one character more', owner: errors,
    before: 'raw.length > ANSWER_LIMIT', after: 'raw.length >= ANSWER_LIMIT' },

  // What the student reads.
  { name: 'an impossible answer is called a wrong token', owner: words,
    before: 'if (!result.possible) {', after: 'if (false) {' },
  { name: 'the explanation counts the right words from zero', owner: words,
    before: 'and word ${result.rightWords + 1} is wrong.', after: 'and word ${result.rightWords} is wrong.' },
  { name: 'an answer without a right word has no hint of its own', owner: words,
    before: '${result.rightWords === 0\n', after: '${result.rightWords < 0\n' },
  { name: 'one measurement is written in the plural', owner: words,
    before: "measurements === 1 ? 'measurement'", after: "measurements === 0 ? 'measurement'" },
  { name: 'the win message counts free calls as measurements', owner: record,
    before: 'explainRecovery(result, answer, token, exercise, measured.length)', after: 'explainRecovery(result, answer, token, exercise, log.length)' },
  { name: 'a wrong candidate is shown as the secret token', owner: words,
    before: 'The secret token was ${token}. Your program returned ${answer}.', after: 'The secret token was ${answer}. Your program returned ${answer}.' },
  { name: 'free calls are recorded as measurements', owner: record,
    before: "log.filter((entry) => entry.method === 'measure')", after: 'log.filter((entry) => entry.method.length > 0)' },
  { name: 'the record shows the answer as the secret token', owner: record,
    before: 'secret_token: token,', after: 'secret_token: answer,' },
  { name: 'the record shows the secret token as the answer', owner: record,
    before: 'returned_token: answer,', after: 'returned_token: token,' },
  { name: 'the record says that every answer is the token', owner: record,
    before: 'same_token: result.won,', after: 'same_token: true,' },
  { name: 'the record has right words in the first exercise', owner: record,
    before: "exercise === 'word-by-word' ? result.rightWords : null", after: 'result.rightWords' },
];
