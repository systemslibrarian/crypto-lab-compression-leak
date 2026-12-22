"""The Compression Leak game: a secret token, your guess, and the length of one encrypted response.

The lab puts a secret token and your guess into one response, compresses the response with gzip
and encrypts it with AES-GCM. You receive only the length of the result. Find the token.

This file is a separate Python version of the game on the page. It uses only the Python standard
library. Compression is real. Encryption is not needed here, because your program never sees the
encrypted bytes: AES-GCM adds a 16-byte tag and changes nothing else about the length.
"""

import re
import secrets
import zlib
from collections import namedtuple

EXERCISES = ("one-of-four", "word-by-word")
CANDIDATES = ("DUSK-FOX-7", "DUSK-BAT-7", "DUSK-CAT-7", "DUSK-HEN-7")
WORDS = (
    "DODO", "DUCK", "FISH", "FROG", "GOAT", "HARE", "LAMB", "LION",
    "MINK", "MOTH", "PONY", "PUMA", "TOAD", "VOLE", "WASP", "WOLF",
)
PLACES = 4
ENDING = "7"
SHAPE = "WORD-WORD-WORD-WORD-7"

MEASUREMENTS = {"one-of-four": 4, "word-by-word": 100}
FREE_CALLS = 100  # info() and measure_separated() together
ANSWER_LIMIT = 64
TAG_BYTES = 16

Evaluation = namedtuple("Evaluation", "possible right_words won")
Result = namedtuple("Result", "won title detail")


def draw_token(exercise):
    """A new secret token: one of the four candidates, or four different words and the ending."""
    if exercise == "one-of-four":
        return secrets.choice(CANDIDATES)
    return "-".join([*secrets.SystemRandom().sample(WORDS, PLACES), ENDING])


def gzip(text):
    """Compress text into the gzip format at zlib's normal level, as the browser does."""
    compressor = zlib.compressobj(6, zlib.DEFLATED, 16 + zlib.MAX_WBITS)
    return compressor.compress(text.encode("ascii")) + compressor.flush()


def check_guess(guess):
    if not re.fullmatch("[A-Z0-9-]{1,24}", guess):
        raise ValueError("Use 1–24 uppercase A–Z, digits or hyphen")


def shared_text(token, guess):
    """The response with the secret token and your guess in one text."""
    check_guess(guess)
    return (
        "Content-Type: text/html\nX-Sample: Training only\n"
        f'<div class="private">csrf_token={token}</div>\n'
        f"<p>Latest submitted lookup: csrf_token={guess}</p>\nEnd synthetic response"
    )


def separated_texts(token, guess):
    """The same two values in two texts. Each text is compressed on its own."""
    check_guess(guess)
    return (
        f'Content-Type: text/html\n<div class="private">csrf_token={token}</div>\n',
        f"Latest submitted lookup: csrf_token={guess}\nEnd synthetic response",
    )


def shared_length(token, guess):
    """The length of the encrypted response when token and guess are compressed together."""
    return len(gzip(shared_text(token, guess))) + TAG_BYTES


def separated_length(token, guess):
    """The length of the encrypted response when token and guess are compressed separately."""
    return sum(len(gzip(text)) for text in separated_texts(token, guess)) + TAG_BYTES


def evaluate(answer, token, exercise):
    won = answer == token
    if exercise == "one-of-four":
        return Evaluation(answer in CANDIDATES, 0, won)
    parts = answer.split("-")
    words = parts[:PLACES]
    possible = (
        len(parts) == PLACES + 1 and parts[PLACES] == ENDING
        and all(word in WORDS for word in words) and len(set(words)) == PLACES
    )
    right = 0
    while possible and right < PLACES and parts[right] == token.split("-")[right]:
        right += 1
    return Evaluation(possible, right, won)


def explain(result, answer, token, exercise, measurements):
    """Say what happened in plain words. The game is over, so the token may be shown."""
    if result.won:
        count = f"{measurements} measurement{'' if measurements == 1 else 's'}"
        return Result(True, "Token recovered", f"the secret token was {token}, returned after {count}")
    if not result.possible and exercise == "one-of-four":
        return Result(False, "This text is not on the list", "return one of the four candidates, exactly as info() gives them")
    if not result.possible:
        return Result(False, "This text cannot be a token", f"a token has the shape {SHAPE}, with {PLACES} different words from the list")
    if exercise == "one-of-four":
        return Result(False, "Wrong candidate", f"the secret token was {token}, your program returned {answer}")
    return Result(False, "Wrong token", f"the secret token was {token}, words right from the left: {result.right_words} of {PLACES}")


def _only(arguments):
    """One argument arrives as itself, any other number of arguments as a list. The page does the same."""
    return arguments[0] if len(arguments) == 1 else list(arguments)


class Game:
    """One fresh game. Your program receives this object as `oracle`."""

    def __init__(self, exercise, token=None):
        if exercise not in EXERCISES:
            raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
        self._exercise = exercise
        self._token = token or draw_token(exercise)
        self._measurements = 0
        self._free_calls = 0

    def _count_free_call(self):
        self._free_calls += 1
        if self._free_calls > FREE_CALLS:
            raise RuntimeError(f"this game allows at most {FREE_CALLS} free calls, info() and measure_separated() together")

    @staticmethod
    def _read_guess(arguments, name):
        guess = _only(arguments)
        if not isinstance(guess, str):
            raise TypeError(f'oracle.{name}(guess) needs one guess as text (str), for example oracle.{name}("DUSK")')
        return guess

    def info(self, *arguments):
        """The public facts: the four candidates, or the word list and the shape of a token."""
        self._count_free_call()
        if _only(arguments) not in (None, [], ()):
            raise TypeError("call oracle.info() with nothing between the parentheses")
        if self._exercise == "one-of-four":
            return {"candidates": list(CANDIDATES)}
        return {"words": list(WORDS), "shape": SHAPE}

    def measure(self, *arguments):
        """The encrypted length in bytes when the token and your guess are compressed together."""
        self._measurements += 1
        budget = MEASUREMENTS[self._exercise]
        if self._measurements > budget:
            raise RuntimeError(f"over budget: this game allows {budget} calls to measure(), and this was call number {self._measurements}")
        return shared_length(self._token, self._read_guess(arguments, "measure"))

    def measure_separated(self, *arguments):
        """The encrypted length in bytes with separate gzip dictionaries for the token and your guess."""
        self._count_free_call()
        return separated_length(self._token, self._read_guess(arguments, "measure_separated"))

    def finish(self, answer):
        if isinstance(answer, bytes):
            raise TypeError('recover(oracle) must return the token as text (str), but it returned bytes. Add .decode("ascii")')
        # The page counts characters as JavaScript does, in UTF-16 units.
        if not isinstance(answer, str) or not 1 <= len(answer.encode("utf-16-le", "surrogatepass")) // 2 <= ANSWER_LIMIT:
            raise TypeError(f"recover(oracle) must return the token as text with 1 to {ANSWER_LIMIT} characters (str)")
        return explain(evaluate(answer, self._token, self._exercise), answer, self._token, self._exercise, self._measurements)


def create_game(exercise):
    return Game(exercise)
