from datetime import UTC, datetime, timedelta, timezone

import pytest

from oppwire.db import UTCDateTime


def test_naive_datetime_cannot_be_stored():
    with pytest.raises(ValueError, match="naive datetime"):
        UTCDateTime().process_bind_param(datetime(2026, 1, 1), None)


def test_offset_converted_before_storing_naive_utc():
    column = UTCDateTime()
    local = datetime(2026, 1, 1, 1, 15, tzinfo=timezone(timedelta(hours=5, minutes=30)))
    stored = column.process_bind_param(local, None)
    assert stored == datetime(2025, 12, 31, 19, 45)
    restored = column.process_result_value(stored, None)
    assert restored.tzinfo is UTC
    assert restored == local
