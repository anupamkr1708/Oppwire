"""API keys live only in the OS keychain. No file fallback on purpose: if there is no keychain, saving a key fails."""
from __future__ import annotations

import logging

import keyring
from keyring.errors import KeyringError, PasswordDeleteError

log = logging.getLogger("oppwire.secrets")

SERVICE = "oppwire"
KEYED_PROVIDERS = ("anthropic", "openai_compat", "gemini", "openrouter")


class SecretStoreError(Exception):
    pass


class SecretStore:
    def get(self, provider: str) -> str | None:
        try:
            return keyring.get_password(SERVICE, provider)
        except KeyringError:
            raise SecretStoreError("OS keychain is not available") from None

    def set(self, provider: str, value: str) -> None:
        try:
            keyring.set_password(SERVICE, provider, value)
        except KeyringError:
            raise SecretStoreError("OS keychain is not available") from None

    def delete(self, provider: str) -> None:
        try:
            keyring.delete_password(SERVICE, provider)
        except PasswordDeleteError:
            log.debug("no stored key for %s, nothing to delete", provider)  # idempotent delete
        except KeyringError:
            raise SecretStoreError("OS keychain is not available") from None

    def has(self, provider: str) -> bool:
        try:
            return bool(self.get(provider))
        except SecretStoreError:
            return False
