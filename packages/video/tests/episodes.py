"""Every episode the package builds: name -> (story panels, reviewed seconds of the MP4).

Hand kept; test_episodes.py fails when it and the folders under episodes/math-101 disagree.
"""
EPISODES = {"matrices": (20, 435.23), "vectors": (19, 392.70), "rounding": (23, 657.07), "sequences": (17, 639.53), "softmax": (17, 637.57), "surprise": (17, 736.40)}   # rounding: re-voiced 2026-12-12 for the bays redraw; the founder reviews this build; sequences: measured 639.53 s, the first full build (LLS-124); softmax: measured 637.57 s, the first full build (LLS-136)
