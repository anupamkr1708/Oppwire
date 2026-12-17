"""Starts a built backend, asks for /health, then closes its pipe the way the app does and expects it to leave.

    python smoke_sidecar.py <binary>
"""
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request


def healthy(port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=2) as r:
            return r.status == 200
    except OSError:
        return False


def main(binary_arg: str) -> None:
    binary = os.path.realpath(binary_arg)  # absolute, so a bare name is never looked up on PATH
    if not (os.path.isfile(binary) and os.access(binary, os.X_OK)):
        sys.exit(f"not an executable file: {binary}")
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as data:
        env = os.environ | {"OPPWIRE_DATA_DIR": data, "OPPWIRE_PORT": str(port), "OPPWIRE_EXIT_WITH_PARENT": "1", "HF_HUB_OFFLINE": "1"}
        proc = subprocess.Popen([binary], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=env, text=True)
        giving_up = threading.Timer(240, proc.kill)
        giving_up.start()
        try:
            if not proc.stdout.readline().startswith("OPPWIRE_ADMIN_TOKEN="):
                sys.exit("the backend did not report a token")
            for _ in range(120):
                if healthy(port):
                    break
                time.sleep(0.5)
            else:
                sys.exit("the backend never answered /health")
            proc.stdin.close()
            proc.wait(timeout=30)
            if healthy(port):
                sys.exit("still answering after its pipe closed")
        finally:
            giving_up.cancel()
            proc.kill()
    print("ok")


if __name__ == "__main__":
    main(sys.argv[1])
