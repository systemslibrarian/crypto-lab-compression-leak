def recover(oracle) -> str:
    candidates = oracle.info()["candidates"]
    print("candidates:", candidates)

    # measure(guess) puts the secret token and your guess into one response, compresses it,
    # encrypts it, and tells you only how many bytes came out.
    guess = candidates[0]
    print(guess, "gives", oracle.measure(guess), "bytes")

    # TODO: find out which candidate is the secret token.
    # You have 4 measurements in each game. The line above uses one of them,
    # so change it or delete it when you write your own measurements.
    # For now this returns a text that is not a token, so it wins no games.
    return "not found"
