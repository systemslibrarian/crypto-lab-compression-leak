def recover(oracle) -> str:
    candidates = oracle.info()["candidates"]

    # All candidates have the same number of characters. So a result can only be shorter
    # because gzip found more repeated text and saved more bytes.
    lengths = {guess: oracle.measure(guess) for guess in candidates}
    print(lengths)

    # The right guess repeats the whole secret token. Its result is the shortest one.
    return min(candidates, key=lambda guess: lengths[guess])
