"""Every episode the package builds: name -> (story panels, reviewed seconds of the MP4).

Hand kept; test_episodes.py fails when it and the folders under episodes/math-101 disagree.
"""
EPISODES = {"matrices": (20, 436.13), "vectors": (19, 392.70), "rounding": (23, 679.93), "sequences": (17, 639.53), "softmax": (17, 637.57)}   # rounding: measured 679.93 s, the LLS-157 bar redraw and its review fixes; sequences: measured 639.53 s, the first full build (LLS-124); softmax: measured 637.57 s, the first full build (LLS-136)
