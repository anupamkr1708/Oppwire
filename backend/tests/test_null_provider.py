from oppwire.llm.base import PostView, UserPrefs
from oppwire.llm.null import NullProvider


async def test_off_provider_leaves_classification_to_the_builtin_classifier():
    provider = NullProvider()
    post = PostView(id="1", source="example", text="Python developer")
    assert await provider.classify_batch([post], UserPrefs(interests=["Python"])) == []
    status = await provider.health()
    assert status.provider == "off"
    assert status.ok
    assert "built-in classifier" in status.message
