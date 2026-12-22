def recover(oracle) -> str:
    words = oracle.info()["words"]
    found = ""  # the part of the token that you know already

    for place in range(4):
        # Put every unused word behind the known part. The dash belongs to the guess,
        # because every word in the token has a dash after it.
        lengths = {}
        for word in words:
            if word not in found:
                lengths[word] = oracle.measure(found + word + "-")

        # The right word makes the repeated text longer, so its result is the shortest.
        found += min(lengths, key=lambda word: lengths[word]) + "-"
        print(found)

    # Every token ends with 7.
    return found + "7"
