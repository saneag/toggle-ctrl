import os
import socket
from pathlib import Path
import subprocess
import tempfile
import unittest


LAUNCHER = Path(__file__).resolve().parents[1] / 'start-toggle-ctrl.sh'


class PullTests(unittest.TestCase):
    def run_launcher(self, fetch_failure=False):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'compose.yaml').write_text('services: {}\n')
            (root / '.env').write_text('DATABASE_URL=keep-private\n')
            binary = root / 'bin'
            binary.mkdir()
            git = binary / 'git'
            git.write_text('''#!/bin/sh
echo "git $*" >> "$CHECK_LOG"
case "$*" in
  *" fetch "*) [ "$CHECK_FETCH_FAIL" = 1 ] && exit 42; exit 0 ;;
esac
''')
            docker = binary / 'docker'
            docker.write_text('''#!/bin/sh
echo "docker $*" >> "$CHECK_LOG"
[ "$1" = info ] && exit 0
exit 43
''')
            # The launcher targets Linux, so flock and GNU stat are stubbed to run anywhere.
            for name in ['flock', 'stat']:
                tool = binary / name
                tool.write_text('#!/bin/sh\n[ "$1" = -c ] && echo 1000\nexit 0\n')
                tool.chmod(0o755)
            git.chmod(0o755)
            docker.chmod(0o755)
            log = root / 'calls.log'
            result = subprocess.run(['bash', str(LAUNCHER), 'start'], capture_output=True,
                                    text=True, env={**os.environ,
                                    'TOGGLE_CTRL_DIR': str(root),
                                    'PATH': str(binary) + ':' + os.environ['PATH'],
                                    'CHECK_LOG': str(log),
                                    'CHECK_FETCH_FAIL': '1' if fetch_failure else '0'})
            self.assertEqual((root / '.env').read_text(), 'DATABASE_URL=keep-private\n')
            return result, log.read_text()

    def test_failed_fetch_stops_before_docker(self):
        result, calls = self.run_launcher(fetch_failure=True)
        self.assertEqual(result.returncode, 42)
        self.assertNotIn('docker ', calls)

    def test_reset_to_origin_main_precedes_docker(self):
        result, calls = self.run_launcher()
        self.assertEqual(result.returncode, 43)  # Stub stops at Compose validation.
        steps = ['fetch --prune origin', 'checkout --force -B main origin/main',
                 'reset --hard origin/main', 'docker info']
        positions = [calls.index(step) for step in steps]
        self.assertEqual(positions, sorted(positions))


class FixedPortTests(unittest.TestCase):
    def run_launcher(self, extra_env=None, env_file=''):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'compose.yaml').write_text('services: {}\n')
            (root / '.env').write_text('DATABASE_URL=x\n' + env_file)
            binary = root / 'bin'
            binary.mkdir()
            for name in ['git', 'docker', 'flock', 'stat']:
                tool = binary / name
                tool.write_text('#!/bin/sh\necho "' + name + ' $*" >> "$CHECK_LOG"\n')
                tool.chmod(0o755)
            log = root / 'calls.log'
            env = {k: v for k, v in os.environ.items() if k not in ('WEB_PORT', 'API_PORT')}
            env.update({'TOGGLE_CTRL_DIR': str(root), 'TOGGLE_CTRL_TUNNEL': 'off',
                        'PATH': str(binary) + ':' + os.environ['PATH'],
                        'CHECK_LOG': str(log), **(extra_env or {})})
            result = subprocess.run(['bash', str(LAUNCHER), 'start'], capture_output=True,
                                    text=True, env=env)
            return result, log.read_text() if log.exists() else ''

    def test_fixed_default_ports_are_used_without_searching(self):
        result, calls = self.run_launcher()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('http://127.0.0.1:5002', result.stdout)
        self.assertIn('http://127.0.0.1:5003/api', result.stdout)

    def test_busy_port_fails_naming_port_and_never_starts_containers(self):
        with socket.socket() as busy:
            busy.bind(('0.0.0.0', 0))
            port = busy.getsockname()[1]
            result, calls = self.run_launcher(env_file='WEB_PORT=%d\n' % port)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(str(port), result.stderr)
        self.assertNotIn(' up ', calls)


if __name__ == '__main__':
    unittest.main()
