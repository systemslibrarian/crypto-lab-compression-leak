# Compression Leak Python kit

This kit plays the same games as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-compression-leak/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/one_of_four.py` and read it. It already makes one measurement.
2. Run it. It returns a text that is not a token, so it wins no games yet.

   ```sh
   python3 run_game.py starters/one_of_four.py
   ```

3. Change the program until it wins. Then do the same with `starters/word_by_word.py`.

On Windows, type `py` instead of `python3`.

## The two exercises

| File | The secret token | Measurements |
| --- | --- | --- |
| `one_of_four.py` | one of four candidates: `DUSK-FOX-7`, `DUSK-BAT-7`, `DUSK-CAT-7`, `DUSK-HEN-7` | 4 |
| `word_by_word.py` | `WORD-WORD-WORD-WORD-7`, with four different words from a public list of 16 | 100 |

Every game picks the secret token at random. The page puts the token and your guess into one web
response, compresses the response with gzip and encrypts it with AES-GCM. Your program receives only
the length of the result. This kit leaves out the encryption and adds the 16 bytes by which AES-GCM
makes the result longer. Return the token as text (`str`, not bytes). You win when it is exactly the
secret token of that game.

One guess without any measurement is right in 1 game out of 4 in the first exercise, and in 1 game
out of 43,680 in the second one.

## The oracle

| Call | What it does |
| --- | --- |
| `oracle.info()` | returns a Python `dict` with `"candidates"`. In the second exercise it has `"words"` and `"shape"` instead. |
| `oracle.measure(guess)` | returns the length in bytes when the token and your guess are compressed together. |
| `oracle.measure_separated(guess)` | returns the length in bytes with separate gzip dictionaries for the token and your guess. This is the fixed version. |

A guess is text with 1 to 24 characters: `A` to `Z`, `0` to `9` and the dash `-`. Only `measure()`
counts as a measurement. The other two calls are free, up to 100 together in one game. A call that
breaks a rule ends the game as an error, as on the page, even when your program catches the error.

When your attack works, replace `measure` by `measure_separated` in a copy of your program and
compare the success rates. Tell `run_game.py` which exercise the copy belongs to:

```sh
python3 run_game.py my_copy.py --exercise one-of-four --trials 100
```

`run_game.py` plays 10 games, prints what happened in each one, and then your success rate with a 95%
interval. Add `--trials 100` to play more games. With more than 20 games it prints only the success rate.

As on the page, your program runs in its own Python process and gets only the methods of the oracle.
The secret values stay in the other process. Your program may use 4 seconds for each game. An error, a
broken rule or more time than that ends the whole run, and the stopped game is not a win and not a loss.

## What is in the kit

- `starters/`: programs for you to finish.
- `solutions/`: one worked answer for each exercise. Try it yourself first.
- `oracle.py`: the response, the two versions of compression, and the rules of the game.
- `run_game.py`: plays the games and counts the wins.
- `labkit/`: small helper functions, such as `xor` and `hex`, and the code that runs your program in its
  own process. You do not need them here.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

The compression in this kit is real. The kit does not encrypt, because your program never sees the
encrypted bytes. The page does the real encryption. Python and your browser may use different gzip
programs, so the lengths can differ by a few bytes.

The fixed version stops only references between the token and your guess. A length can still depend
on the token itself. For example, with zlib 1.3 a token such as `DUCK-LAMB-MINK-LION-7` makes every
result of `measure_separated()` 2 bytes shorter, because `K-L` appears twice in it. This happens for
160 of the 43,680 tokens. The worked program does not notice it, because it only compares guesses with
each other.
