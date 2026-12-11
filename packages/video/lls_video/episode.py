"""Load an episode's scene code from packages/video/episodes/<course>/<episode>/ (LLS-97).

An episode folder holds script.py (segments(), story(), the narration and the
silence) and scenes.py (draw(k), one picture per segment). Neither is a
package: the folder names carry hyphens, so each file is loaded by path.
"""
import hashlib
import importlib.util
import sys


def _load(ep, name):
    path = ep.code_dir / f"{name}.py"
    mod_name = "lls_video_episode_" + hashlib.sha1(str(path.resolve()).encode()).hexdigest()[:12]   # per file
    if mod_name in sys.modules:
        return sys.modules[mod_name]
    spec = importlib.util.spec_from_file_location(mod_name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[mod_name] = mod
    spec.loader.exec_module(mod)
    return mod


def load_script(ep):
    """script.py, which needs no renderer."""
    return _load(ep, "script")


def load_scenes(ep):
    """scenes.py, which draws with skia."""
    return _load(ep, "scenes")
