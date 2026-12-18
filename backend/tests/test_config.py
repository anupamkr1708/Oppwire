import json

import pytest

from oppwire.config import DEFAULT_PORT, DEFAULT_TAURI_ORIGINS, load_config


def test_config_precedence_and_cors_origins(tmp_path):
    env = {"OPPWIRE_DATA_DIR": str(tmp_path)}
    defaults = load_config(env)
    assert defaults.port == DEFAULT_PORT
    assert defaults.cors_origins == list(DEFAULT_TAURI_ORIGINS)

    (tmp_path / "config.json").write_text(json.dumps({
        "port": 4567, "extension_id": "file", "tauri_origins": ["tauri://example"],
    }))
    config = load_config(env)
    assert config.data_dir == tmp_path
    assert config.port == 4567
    assert config.cors_origins == ["tauri://example", "chrome-extension://file"]

    override = load_config({
        **env, "OPPWIRE_PORT": "5678", "OPPWIRE_EXTENSION_ID": "env",
        "OPPWIRE_DEV_ORIGIN": "http://localhost:1420",
    })
    assert override.port == 5678
    assert override.cors_origins == [
        "tauri://example", "http://localhost:1420", "chrome-extension://env",
    ]


@pytest.mark.parametrize("port", [1024, 65535])
def test_port_bounds_are_inclusive(tmp_path, port):
    config = load_config({"OPPWIRE_DATA_DIR": str(tmp_path), "OPPWIRE_PORT": str(port)})
    assert config.port == port


@pytest.mark.parametrize("port", [1023, 65536])
def test_reject_out_of_range_file_port(tmp_path, port):
    (tmp_path / "config.json").write_text(json.dumps({"port": port}))
    with pytest.raises(ValueError, match="port out of range"):
        load_config({"OPPWIRE_DATA_DIR": str(tmp_path)})
