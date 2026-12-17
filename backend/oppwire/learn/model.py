"""Multinomial logistic regression in numpy. Retrained from scratch each time: a few thousand rows take about a second."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass
class LogReg:
    classes: list[str]
    weights: np.ndarray  # (classes, dims)
    bias: np.ndarray

    def proba(self, X: np.ndarray) -> np.ndarray:
        return _softmax(X @ self.weights.T + self.bias)


def _softmax(z: np.ndarray) -> np.ndarray:
    e = np.exp(z - z.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


def fit(X: np.ndarray, y: list[str], sample_weight: np.ndarray, l2: float = 1e-3, epochs: int = 500, lr: float = 2.0) -> LogReg:
    classes = sorted(set(y))
    index = np.array([classes.index(c) for c in y])
    rows = np.bincount(index)
    w = sample_weight * len(y) / (len(classes) * rows[index])  # by row count: a rare class counts as much as a common one
    w = (w / w.sum()).astype(np.float32)[:, None]
    target = np.eye(len(classes), dtype=np.float32)[index]
    feats = X.astype(np.float32)
    weights = np.zeros((len(classes), feats.shape[1]), dtype=np.float32)
    bias = np.zeros(len(classes), dtype=np.float32)
    for _ in range(epochs):
        error = w * (_softmax(feats @ weights.T + bias) - target)
        weights -= lr * (error.T @ feats + l2 * weights)
        bias -= lr * error.sum(axis=0)
    return LogReg(classes, weights, bias)
