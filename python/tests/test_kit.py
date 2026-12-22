"""Checks for the take-home kit. Run from this folder's parent: python3 -m unittest discover -s tests"""

import gzip
import io
import json
import subprocess
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import oracle  # noqa: E402
import run_game  # noqa: E402

FIXTURE = json.loads((ROOT / "fixtures" / "token-recovery.json").read_text(encoding="utf-8"))
FILES = {"one-of-four": "one_of_four.py", "word-by-word": "word_by_word.py"}
FOX = "DUSK-FOX-7"
TOKEN = "WASP-LION-DUCK-MOTH-7"


def program(source):
    """Turn program text into the function that run_game.py calls."""
    namespace = {"__name__": "__student__"}
    exec(source, namespace)
    return namespace["recover"]


def play(function, exercise, token=None):
    """Play one game the way run_game.py does, without the printed text. The token may be fixed."""
    create = oracle.create_game
    oracle.create_game = lambda name: oracle.Game(name, token)
    try:
        with redirect_stdout(io.StringIO()):
            return run_game.play(function, exercise)
    finally:
        oracle.create_game = create


class LengthTests(unittest.TestCase):
    def test_texts_and_streams_made_by_gnu_gzip_are_reproduced(self):
        record = FIXTURE["record"]
        self.assertEqual(oracle.shared_text(record["token"], record["guess"]), record["shared_text"])
        self.assertEqual(list(oracle.separated_texts(record["token"], record["guess"])), record["separated_texts"])
        shared = bytes.fromhex(record["shared_gzip"])
        separated = [bytes.fromhex(part) for part in record["separated_gzip"]]
        self.assertEqual(gzip.decompress(shared).decode(), record["shared_text"])
        self.assertEqual([gzip.decompress(part).decode() for part in separated], record["separated_texts"])
        self.assertEqual(gzip.decompress(oracle.gzip(record["shared_text"])).decode(), record["shared_text"])
        # The kit adds 16 bytes instead of encrypting. The real AES-GCM ciphertexts are exactly that much longer.
        self.assertEqual(len(bytes.fromhex(record["shared_ciphertext"])), len(shared) + oracle.TAG_BYTES)
        self.assertEqual(len(bytes.fromhex(record["separated_ciphertext"])), sum(map(len, separated)) + oracle.TAG_BYTES)

    def test_the_same_guess_is_the_shortest_as_with_gnu_gzip(self):
        tolerance = FIXTURE["length_tolerance"]
        for row in FIXTURE["lengths"]:
            shared = [oracle.shared_length(row["token"], guess) for guess in row["guesses"]]
            separated = [oracle.separated_length(row["token"], guess) for guess in row["guesses"]]
            shortest = [guess for guess, length in zip(row["guesses"], shared) if length == min(shared)]
            self.assertEqual(shortest, [row["right_guess"]])
            self.assertEqual(len(set(separated)), 1)
            for own, expected in zip(shared + separated, row["shared_lengths"] + row["separated_lengths"]):
                self.assertLessEqual(abs(own - expected), tolerance)


class GameTests(unittest.TestCase):
    def test_limits_and_public_facts(self):
        self.assertEqual(oracle.MEASUREMENTS, {"one-of-four": 4, "word-by-word": 100})
        self.assertEqual((oracle.FREE_CALLS, oracle.ANSWER_LIMIT, oracle.TAG_BYTES), (100, 64, 16))
        self.assertEqual(oracle.Game("one-of-four", FOX).info(), {"candidates": ["DUSK-FOX-7", "DUSK-BAT-7", "DUSK-CAT-7", "DUSK-HEN-7"]})
        facts = oracle.Game("word-by-word", TOKEN).info()
        self.assertEqual(facts["words"], "DODO DUCK FISH FROG GOAT HARE LAMB LION MINK MOTH PONY PUMA TOAD VOLE WASP WOLF".split())
        self.assertEqual(facts, {"words": facts["words"], "shape": "WORD-WORD-WORD-WORD-7"})

    def test_every_game_has_a_new_token(self):
        self.assertEqual({oracle.draw_token("one-of-four") for _ in range(200)}, set(oracle.CANDIDATES))
        draws = [oracle.draw_token("word-by-word").split("-") for _ in range(600)]
        for place in range(oracle.PLACES):
            self.assertEqual({draw[place] for draw in draws}, set(oracle.WORDS))
        self.assertTrue(all(len(set(draw)) == 5 and draw[4] == "7" for draw in draws))

    def test_only_the_exact_token_wins_and_every_result_is_explained(self):
        rows = (
            ("one-of-four", FOX, FOX, "Token recovered", "returned after 0 measurements"),
            ("one-of-four", FOX, "DUSK-CAT-7", "Wrong candidate", "token was DUSK-FOX-7"),
            ("one-of-four", FOX, "dusk-fox-7", "This text is not on the list", "info()"),
            ("one-of-four", FOX, FOX + "\n", "This text is not on the list", "info()"),
            ("word-by-word", TOKEN, TOKEN, "Token recovered", ""),
            ("word-by-word", TOKEN, "WASP-LION-DUCK-WOLF-7", "Wrong token", "3 of 4"),
            ("word-by-word", TOKEN, "WASP-LION-MOTH-DUCK-7", "Wrong token", "2 of 4"),
            ("word-by-word", TOKEN, "MOTH-LION-DUCK-WASP-7", "Wrong token", "0 of 4"),
            ("word-by-word", TOKEN, "WASP-LION-DUCK-MOTH-8", "This text cannot be a token", oracle.SHAPE),
            ("word-by-word", TOKEN, "WASP-LION-DUCK-MOTH", "This text cannot be a token", oracle.SHAPE),
            ("word-by-word", TOKEN, "WASP-LION-DUCK-MOTH-7-7", "This text cannot be a token", oracle.SHAPE),
            ("word-by-word", TOKEN, "WASP-LION-DUCK-DUCK-7", "This text cannot be a token", oracle.SHAPE),
            ("word-by-word", TOKEN, "WASP-LION-DUCK-BIRD-7", "This text cannot be a token", oracle.SHAPE),
        )
        for exercise, token, answer, title, detail in rows:
            result = oracle.Game(exercise, token).finish(answer)
            self.assertEqual((result.won, result.title), (answer == token, title), answer)
            self.assertIn(detail, result.detail)

    def test_wrong_guesses_and_wrong_answers_stop_the_game(self):
        for name in ("measure", "measure_separated"):
            for wrong in ((), (None,), (7,), (b"DUSK",), (["DUSK"],), ("DUSK", "FOX")):
                with self.assertRaisesRegex(TypeError, "one guess as text"):
                    getattr(oracle.Game("one-of-four", FOX), name)(*wrong)
            for wrong in ("", "dusk", "DUSK FOX", "DUSK\n", "csrf_token=DUSK", "A" * 25):
                with self.assertRaisesRegex(ValueError, "Use 1–24 uppercase"):
                    getattr(oracle.Game("one-of-four", FOX), name)(wrong)
        with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
            oracle.Game("one-of-four", FOX).info("please")
        with self.assertRaisesRegex(TypeError, "decode"):
            oracle.Game("one-of-four", FOX).finish(FOX.encode())
        for wrong in ("", "x" * 65, "\U0001f98a" * 33, 7, True, None, [FOX]):
            with self.assertRaisesRegex(TypeError, "1 to 64 characters"):
                oracle.Game("one-of-four", FOX).finish(wrong)
        self.assertFalse(oracle.Game("one-of-four", FOX).finish("\U0001f98a" * 32).won)

    def test_the_stated_number_of_calls_is_allowed_and_no_more(self):
        for exercise, budget in oracle.MEASUREMENTS.items():
            game = oracle.Game(exercise)
            for _ in range(budget):
                game.measure("DUSK")
            with self.assertRaisesRegex(RuntimeError, f"allows {budget} calls"):
                game.measure("DUSK")
            free = oracle.Game(exercise)
            free.info()
            for _ in range(oracle.FREE_CALLS - 1):
                free.measure_separated("DUSK")
            free.measure("DUSK")
            with self.assertRaisesRegex(RuntimeError, "at most 100 free calls"):
                free.measure_separated("DUSK")

    def test_a_caught_error_still_ends_the_game(self):
        source = (
            "def recover(oracle):\n"
            "    try:\n        oracle.measure('no lower case')\n    except Exception:\n        pass\n"
            f"    return {FOX!r}\n"
        )
        with self.assertRaisesRegex(ValueError, "Use 1–24 uppercase"):
            play(program(source), "one-of-four", FOX)


class ProgramTests(unittest.TestCase):
    def test_solutions_win_fresh_games_and_starters_do_not(self):
        for exercise, name in FILES.items():
            solution = run_game.load_program(ROOT / "solutions" / name)
            starter = run_game.load_program(ROOT / "starters" / name)
            for _ in range(20):
                self.assertTrue(play(solution(), exercise).won, exercise)
                self.assertFalse(play(starter(), exercise).won, exercise)

    def test_solutions_learn_nothing_when_the_dictionaries_are_separate(self):
        # DUCK-LAMB-MINK-LION-7 contains K-L twice. That can make its lengths shorter, but all guesses still tie.
        tokens = {"one-of-four": oracle.CANDIDATES, "word-by-word": (TOKEN, "PUMA-HARE-TOAD-VOLE-7", "DODO-DUCK-FISH-FROG-7", "DUCK-LAMB-MINK-LION-7")}
        first = {"one-of-four": FOX, "word-by-word": "DODO-DUCK-FISH-FROG-7"}
        for exercise, name in FILES.items():
            source = (ROOT / "solutions" / name).read_text(encoding="utf-8")
            control = source.replace("oracle.measure(", "oracle.measure_separated(")
            self.assertNotEqual(control, source)
            # All lengths tie, so the program always returns its first choice, whatever the token is.
            for token in tokens[exercise]:
                self.assertEqual(play(program(control), exercise, token).won, token == first[exercise])

    def test_the_command_line_picks_the_exercise_and_counts(self):
        for folder, name, line in (
            ("solutions", "one_of_four.py", "one-of-four: 2/2 wins"),
            ("solutions", "word_by_word.py", "word-by-word: 2/2 wins"),
            ("starters", "one_of_four.py", "one-of-four: 0/2 wins"),
            ("starters", "word_by_word.py", "word-by-word: 0/2 wins"),
        ):
            command = [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / folder / name), "--trials", "2"]
            done = subprocess.run(command, capture_output=True, text=True, check=True)
            self.assertIn(line, done.stdout)


if __name__ == "__main__":
    unittest.main()
