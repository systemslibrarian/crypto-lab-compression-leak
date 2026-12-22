def recover(oracle) -> str:
    info = oracle.info()
    words = info["words"]
    print("words:", words)
    print("a token looks like", info["shape"], "and uses no word twice")

    # A guess does not have to be a complete token. You may send 1 to 24 characters:
    # capital letters, digits and dashes.
    guess = words[0]
    print(guess, "gives", oracle.measure(guess), "bytes")

    # TODO: find the secret token with at most 100 measurements in each game.
    # There are 43,680 possible tokens, so you cannot try them all.
    # For now this returns a text that is not a token, so it wins no games.
    return "not found"
