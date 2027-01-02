"""Every test of the fixture against a server of its own, on a free port: python3 tests/run.py (after npm run build)."""
import os
import subprocess
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
if not (here.parents[2] / 'packages/core/dist/nowind.min.css').exists():
    sys.exit('packages/core/dist is missing. Run npm ci && npm run build at the repository root.')
server = subprocess.Popen(['node', 'server.mjs'], cwd=here.parent, env={**os.environ, 'PORT': '0'}, stdout=subprocess.PIPE, text=True)
try:
    origin = server.stdout.readline().strip()
    env = {**os.environ, 'PORT': origin.rsplit(':', 1)[1]}
    print('Serving', here.parent, 'at', origin, flush=True)
    failed = []
    for name, *command in [('stream.test.mjs', 'node', '--test'), *((f, sys.executable) for f in ['app.py', 'review.py', 'journey.py', 'parts.py'])]:
        print('\n#', name, flush=True)
        if subprocess.run([*command, str(here / name)], cwd=here.parent, env=env).returncode:
            failed.append(name)
finally:
    server.terminate()
print('\nFAILED: ' + ', '.join(failed) if failed else '\nAll passed.')
sys.exit(1 if failed else 0)
