"""Claiming the port, and leaving when the app that started us goes away."""
from __future__ import annotations

import logging
import os
import socket
import time
from collections.abc import Callable

from .config import HOST

log = logging.getLogger("oppwire.lifetime")


def bind(port: int) -> socket.socket:
    """Raises OSError when something else holds the port."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    if os.name != "nt":  # on Windows this option would let us take a port that is in use
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        sock.bind((HOST, port))
        sock.listen()  # at once: a second copy must not be able to bind while we are still starting
    except OSError:
        sock.close()
        raise
    return sock


def claim_stdin():
    """Moves the app's pipe off stdin. On Windows a read pending on stdin can hang library loading and
    process creation, and programs we start must not inherit the pipe."""
    pipe = os.dup(0)
    null = os.open(os.devnull, os.O_RDONLY)
    os.dup2(null, 0)
    os.close(null)
    return open(pipe, "rb", buffering=0)


def watch(stream, stop: Callable[[], None], hard_exit: Callable[[], None], grace: float = 3.0) -> None:
    """The app holds the other end of `stream` and never writes to it, so end of file means it is gone,
    however it went. A transcription or download in a thread cannot be interrupted, hence the hard exit."""
    try:
        while stream.read(1024):
            pass
    except (OSError, ValueError):
        log.info("app pipe closed with an error, shutting down", exc_info=True)
    stop()
    time.sleep(grace)
    hard_exit()
