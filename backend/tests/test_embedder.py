from types import SimpleNamespace
from unittest.mock import Mock

import numpy as np
import pytest

from oppwire.learn.embedder import ModelUnavailable, OnnxEmbedder, load_embedder


def test_empty_input_skips_tokenization_and_inference():
    session = Mock()
    session.get_inputs.return_value = []
    tokenizer = Mock()
    result = OnnxEmbedder(session, tokenizer).embed([])
    assert result.shape == (0, 384)
    assert result.dtype == np.float32
    tokenizer.encode_batch.assert_not_called()
    session.run.assert_not_called()


@pytest.mark.parametrize("with_types", [False, True])
def test_batches_preserve_order_and_ignore_padding(with_types):
    inputs = {"input_ids", "attention_mask"}
    if with_types:
        inputs.add("token_type_ids")
    batches = []

    def encode_batch(texts):
        batches.append(texts)
        return [
            SimpleNamespace(ids=[int(text.split()[-1]), 4, 0],
                            attention_mask=[1, 1, 0], type_ids=[0, 1, 0])
            for text in texts
        ]

    def run(outputs, feed):
        assert set(feed) == inputs
        assert all(arr.dtype == np.int64 for arr in feed.values())
        ids = feed["input_ids"]
        np.testing.assert_array_equal(feed["attention_mask"], ids != 0)
        if with_types:
            np.testing.assert_array_equal(feed["token_type_ids"], [[0, 1, 0]] * len(ids))
        # Two real tokens point along different axes. Padding would swamp both.
        hidden = np.zeros((len(ids), 3, 2), dtype=np.float32)
        hidden[:, 0, 0] = ids[:, 0]
        hidden[:, 1, 1] = ids[:, 1]
        hidden[:, 2, :] = 1000
        return [hidden]

    session = SimpleNamespace(get_inputs=lambda: [SimpleNamespace(name=k) for k in inputs], run=run)
    embedder = OnnxEmbedder(session, SimpleNamespace(encode_batch=encode_batch))
    texts = [f"post {i}" for i in range(1, 34)]
    result = embedder.embed(texts)
    prefixed = [f"query: {text}" for text in texts]
    assert batches == [prefixed[:32], prefixed[32:]]
    expected = np.array([[i, 4] for i in range(1, 34)])
    expected = expected / np.linalg.norm(expected, axis=1, keepdims=True)
    assert result.dtype == np.float32
    np.testing.assert_allclose(result, expected, rtol=1e-6)


def test_load_failure_becomes_model_unavailable(monkeypatch):
    download = Mock(side_effect=OSError("model cache unavailable"))
    monkeypatch.setattr("huggingface_hub.hf_hub_download", download)
    with pytest.raises(ModelUnavailable, match="OSError"):
        load_embedder()
    download.assert_called_once()
