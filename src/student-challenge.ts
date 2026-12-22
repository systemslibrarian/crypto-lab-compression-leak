import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import oneSolution from '../python/solutions/one_of_four.py?raw';
import wordSolution from '../python/solutions/word_by_word.py?raw';
import oneStarter from '../python/starters/one_of_four.py?raw';
import wordStarter from '../python/starters/word_by_word.py?raw';
import {
  FREE_CALLS,
  MEASUREMENTS,
  SHAPE,
  WORDS,
  createTokenRecoveryChallenge,
} from './challenge/token-recovery';

/** The shared panel can also run JavaScript. This lab offers Python only, so this is never shown. */
const UNUSED_JAVASCRIPT = 'async function attack() { return ""; }';

const SUCCESS = 'Success is the share of fresh games in which your program returned exactly the secret token. The result is about the small invented response of this lab and its public lists. It does not mean that AES-GCM is broken, and it does not say how well such an attack works on a real website.';

/** The shared quick reference says that recover() returns bytes. This lab needs text. */
const QUICK_REFERENCE = 'In this lab, <code>recover(oracle)</code> returns the token as text (<code>str</code>), not as bytes, for example <code>return "DUSK-FOX-7"</code>.';

const CALLS = 'oracle.measure(guess) puts the secret token and your guess into one response, compresses it with gzip, encrypts it with AES-GCM, and returns the length of the result in bytes as an int. oracle.measure_separated(guess) does the same with separate gzip dictionaries for the token and for your guess. A guess is text (str) with 1 to 24 characters: A to Z, 0 to 9 and the dash (-).';

const ONE_API = `def recover(oracle) -> str. oracle.info() returns a Python dict with "candidates", a list of four texts. ${CALLS}`;

const WORD_API = `def recover(oracle) -> str. oracle.info() returns a Python dict with "words", a list of ${WORDS.length} texts, and "shape", which is the text "${SHAPE}". ${CALLS}`;

const budget = (measurements: number): string =>
  `${measurements} calls to measure(). The calls info() and measure_separated() are free, up to ${FREE_CALLS} together in one game.`;

const CONSTRUCTION = 'The invented web response from the workbench above. It contains the secret token and also repeats your guess. The whole response is compressed with gzip and then encrypted with AES-256-GCM. The length counts all encrypted bytes, including the 16-byte authentication tag.';

const ATTACKS_LINK = {
  href: 'https://doi.org/10.17487/RFC7457',
  label: 'RFC 7457, section 2.6: CRIME, TIME and BREACH, attacks that use compression',
};

export const oneOfFour: StudentExercise<string> = {
  id: 'compression-one-of-four',
  label: 'Find the token among four candidates',
  description:
    'The secret token is one of the four candidates that you can compare in the workbench above. Every game picks one of them at random.',
  inputHint: 'Return the token as text (str), exactly as it is written in the list of candidates.',
  apiHint: ONE_API,
  metric: { kind: 'recovery', explanation: SUCCESS },
  card: {
    construction: CONSTRUCTION,
    game: 'Find out which candidate is the secret token of this game. You win when you return exactly that token.',
    budget: budget(MEASUREMENTS['one-of-four']),
    predict:
      'Before you run anything, decide how often a program wins that always returns the first candidate. Then decide what the right guess does to the length.',
    notes: [
      'All four candidates have 10 characters, so a different length does not come from a longer guess.',
      'Inside one game, the same guess always gives the same length. You do not have to measure it twice.',
      'A gzip dictionary is the earlier text to which gzip can refer back. With separate dictionaries, gzip cannot refer from your guess to the token.',
    ],
    links: [
      ATTACKS_LINK,
      { href: 'https://doi.org/10.17487/RFC1952', label: 'RFC 1952: the gzip format' },
    ],
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: oneStarter, apiHint: ONE_API },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: oneSolution,
    title: 'Measure every candidate and take the shortest result',
    prediction: 'Every fresh game is won: 100% success. A program that always returns the same candidate wins about 1 game in 4.',
    explanation:
      'gzip replaces a repeated piece of text by a short reference to an earlier copy. When your guess is the secret token, the whole token appears twice, so gzip saves the most bytes. Encryption hides the text, but it does not hide the length. The fixed version compresses the token and your guess with separate gzip dictionaries, so a reference from your guess to the token is impossible. In this game all four guesses then give the same length, and the same program is right only by luck, in about 1 game in 4.',
  },
  createGame: () => createTokenRecoveryChallenge('one-of-four'),
};

export const wordByWord: StudentExercise<string> = {
  id: 'compression-word-by-word',
  label: 'Find a longer token word by word',
  description:
    `Now the token has the shape ${SHAPE}. The four words are different and come from a public list of ${WORDS.length} words. That makes 43,680 possible tokens, so you cannot measure them all.`,
  inputHint: `Return the complete token as text (str), with the dashes and the 7 at the end, for example "${WORDS.slice(0, 4).join('-')}-7".`,
  apiHint: WORD_API,
  metric: { kind: 'recovery', explanation: SUCCESS },
  card: {
    construction: CONSTRUCTION,
    game: 'Find the whole token. You win when you return exactly the secret token of this game, with all four words in the right order.',
    budget: budget(MEASUREMENTS['word-by-word']),
    predict:
      'Before you write code, decide how many measurements you need when you find one word at a time.',
    notes: [
      'A guess does not have to be a complete token.',
      'Every word has four letters. The number of possible tokens is 16 · 15 · 14 · 13 = 43,680.',
      'Browsers and Python may use different gzip programs. So the lengths on this page and in the Python kit can differ by a few bytes.',
    ],
    links: [
      ATTACKS_LINK,
      { href: 'https://doi.org/10.17487/RFC1951', label: 'RFC 1951, section 2: how gzip’s compression method replaces repeated text' },
    ],
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: wordStarter, apiHint: WORD_API },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: wordSolution,
    title: 'Extend the known part by one word at a time',
    prediction: 'Every fresh game is won: 100% success with 58 measurements. With measure_separated() the same program wins about 1 game in 43,680.',
    explanation:
      'The program puts each unused word behind the part of the token that it already knows. The right word makes the repeated piece of text longer, so gzip saves more bytes, and the shortest result shows the word. Each word is found on its own, so 16 + 15 + 14 + 13 = 58 measurements are enough. With separate gzip dictionaries every word that this program tries gives the same length, so the lengths do not show which word is right. This fix stops references between the token and your guess. It does not hide lengths in general. RFC 7457 also says that real websites need to randomize such tokens. One way is to write the token differently in every response.',
  },
  createGame: () => createTokenRecoveryChallenge('word-by-word'),
};

export function mountCompressionChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace');
  return mountStudentWorkspace(panel, {
    exercises: [oneOfFour, wordByWord],
    kind: 'Recover',
    level: 'Intermediate',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Find a secret token when you can see only how long the encrypted responses are.',
    intro:
      'The response in this lab contains a secret token and also repeats your guess. It is first compressed and then encrypted. You cannot read the encrypted response, but you can see its length. Write a Python program that finds the token from these lengths, and then test your program on the fixed version with separate gzip dictionaries.',
    rules:
      'Every game picks a secret token at random and makes a new AES-256-GCM key. You win a game when your program returns exactly the secret token of that game. An exception, a wrong return type, too many calls or a timeout stops the run as an error. It is never counted as a win.',
    runtimeHint:
      'Every game starts your program again from the beginning, with a new random token. Your Python and the lab both run inside this page, and no real website is involved. A program that needs more than 4 seconds is stopped, and the next run starts clean.',
    traceHint:
      'This shows what your program asked, what it received, and which token was right.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'In the workbench above, press “Compare four equal-length guesses”. Write down which guess gives the shortest result, and why.',
        'In the first exercise, write a program that always returns the first candidate. Predict how often it wins in 20 games, then run it.',
        'Write the attack for the first exercise. Then replace measure by measure_separated in your program, run 20 games, and compare the two success rates.',
        'Write the attack for the second exercise. Count the measurements in one game and compare the number with 43,680.',
        'Explain why separate gzip dictionaries stop both programs, although the encryption is the same.',
      ],
      handIn: 'Hand in your two programs, the exported results and two or three sentences that answer the last step.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: { href: 'compression-leak-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'compression-leak-challenge.json',
    onMount: (mounted) => {
      for (const item of mounted.querySelectorAll('#student-python-reference li')) {
        const text = item.textContent ?? '';
        if (text.includes('serialized bytes')) item.innerHTML = QUICK_REFERENCE;
        else if (text.includes('byte format on the card')) item.remove();
      }
      // The shared panel names the box with the printed text like the section around it.
      // Screen readers list both, so give the box a name of its own.
      const printed = mounted.querySelector('#student-output');
      printed?.removeAttribute('aria-labelledby');
      printed?.setAttribute('aria-label', 'Printed text');
    },
  });
}
