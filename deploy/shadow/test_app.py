import json
import os
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from threading import Barrier, Event
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

import app

VIDEO_ID = "dQw4w9WgXcQ"
AUTH = {"Authorization": "Bearer test-token"}
INGEST = "/shadow-api/v1/ingest"


@pytest.fixture(autouse=True)
def configure(monkeypatch, tmp_path):
    monkeypatch.setenv("SHADOW_TOKEN", "test-token")
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setattr(app.YouTubeTranscriptApi, "list", Mock(side_effect=AssertionError("network")))
    monkeypatch.setattr(app.YoutubeDL, "extract_info", Mock(side_effect=AssertionError("network")))
    monkeypatch.setattr(app.requests.sessions.Session, "request", Mock(side_effect=AssertionError("network")))


def events(response):
    return [(name.removeprefix("event: "), json.loads(data.removeprefix("data: ")))
            for name, data in (block.splitlines() for block in response.text.strip().split("\n\n"))]


@pytest.mark.parametrize("url", [
    VIDEO_ID,
    f"https://youtu.be/{VIDEO_ID}?si=x",
    f"https://www.youtube.com/watch?v={VIDEO_ID}&t=9",
    f"music.youtube.com/watch?v={VIDEO_ID}",
    f"https://m.youtube.com/shorts/{VIDEO_ID}",
    f"https://youtube.com/live/{VIDEO_ID}",
    f"https://www.youtube-nocookie.com/embed/{VIDEO_ID}",
])
def test_extract_id(url):
    assert app.extract_id(url) == VIDEO_ID


@pytest.mark.parametrize("url", [
    f"https://youtube.com.evil.test/watch?v={VIDEO_ID}",
    f"https://youtube.com@evil.test/watch?v={VIDEO_ID}",
    f"https://evil.test@youtube.com/watch?v={VIDEO_ID}",
    f"file://youtube.com/embed/{VIDEO_ID}",
    f"https://youtu.be/{VIDEO_ID}/extra",
    f"https://youtube.com/watch?v={VIDEO_ID}&v=another",
    "invalid",
    None,
])
def test_rejects_invalid_id(url):
    with pytest.raises(ValueError):
        app.extract_id(url)


def test_auth_and_input(monkeypatch):
    with TestClient(app.app) as client:
        assert client.get("/shadow-api/v1/health").json() == {"ok": True}
        assert client.post(INGEST, json={"url": VIDEO_ID}).status_code == 401
        assert client.post(INGEST, headers=AUTH, json={"url": "https://evil.test"}).status_code == 400
        assert client.post(INGEST, headers=AUTH, content=b"[" * 2000).status_code == 400
        assert client.post(INGEST, headers=AUTH, content=b"x" * 4097).status_code == 400
        monkeypatch.delenv("SHADOW_TOKEN")
        assert client.post(INGEST, headers=AUTH).status_code == 503
        monkeypatch.setenv("SHADOW_TOKEN", "")
        assert client.post(INGEST, headers=AUTH).status_code == 503


def track(*rows, generated=False):
    return Mock(is_generated=generated, fetch=Mock(return_value=[
        SimpleNamespace(start=start, duration=duration, text=text) for start, duration, text in rows
    ]))


@pytest.mark.parametrize("official", [True, False])
def test_ingest_aligns_and_caches(monkeypatch, tmp_path, official):
    ja = track((2, 2, "本"), (0, 3, " 日 "), (1, 0.5, " "))
    vi = track((0, 1, "short"), (1, 3, "long"))
    ja.translate.return_value = vi
    tracks = Mock()
    tracks.find_transcript.return_value = ja
    if official:
        tracks.find_manually_created_transcript.return_value = vi
    else:
        tracks.find_manually_created_transcript.side_effect = RuntimeError
    listing = Mock(return_value=tracks)
    monkeypatch.setattr(app.YouTubeTranscriptApi, "list", listing)
    title = Mock()
    title.json.return_value = {"title": "日本語"}
    oembed = Mock(return_value=title)
    monkeypatch.setattr(app.requests, "get", oembed)

    with TestClient(app.app) as client:
        response = client.post(INGEST, headers=AUTH, json={"url": f"https://youtu.be/{VIDEO_ID}"})
        cached = client.post(INGEST, headers=AUTH, json={"url": VIDEO_ID})
    assert response.headers["content-type"].startswith("text/event-stream")
    assert response.headers["cache-control"] == "no-cache"
    assert response.headers["x-accel-buffering"] == "no"
    assert events(response) == [
        ("progress", {"stage": "fetching_captions"}),
        ("ready", {
            "videoId": VIDEO_ID, "title": "日本語", "origin": "youtube-manual", "cues": [
                {"start": 0, "end": 2, "text": "日", "vi": "short"},
                {"start": 2, "end": 4, "text": "本", "vi": "long"},
            ],
        }),
    ]
    assert events(cached) == events(response)
    assert json.loads((tmp_path / f"{VIDEO_ID}.json").read_bytes()) == events(response)[1][1]
    listing.assert_called_once_with(VIDEO_ID)
    tracks.find_transcript.assert_called_once_with(["ja"])
    tracks.find_manually_created_transcript.assert_called_once_with(["vi"])
    if official:
        ja.translate.assert_not_called()
    else:
        ja.translate.assert_called_once_with("vi")
    oembed.assert_called_once_with("https://www.youtube.com/oembed", timeout=5,
                                   params={"url": app.watch_url(VIDEO_ID), "format": "json"})


def test_fallback_json3_and_optional_vi(monkeypatch, tmp_path):
    monkeypatch.setattr(app.YouTubeTranscriptApi, "list", Mock(side_effect=RuntimeError))
    monkeypatch.setattr(app.requests, "get", Mock(side_effect=app.requests.Timeout))
    downloader = Mock()
    downloader.__enter__ = Mock(return_value=downloader)
    downloader.__exit__ = Mock()
    downloader.extract_info.return_value = {"automatic_captions": {
        "ja-orig": [{"ext": "json3", "url": "ja"}],
        "vi": [{"ext": "json3", "url": "vi"}],
    }}
    downloader.urlopen.side_effect = [BytesIO(json.dumps({"events": [
        {"tStartMs": 1000, "dDurationMs": 2500, "segs": [{"utf8": "はい"}]},
        {"tStartMs": 2500, "dDurationMs": 1000, "segs": [{"utf8": " "}]},
    ]}).encode()), RuntimeError("optional translation failed")]
    ytdlp = Mock(return_value=downloader)
    monkeypatch.setattr(app, "YoutubeDL", ytdlp)

    with TestClient(app.app) as client:
        result = events(client.post(INGEST, headers=AUTH, json={"url": VIDEO_ID}))
    assert result[-1] == ("ready", {
        "videoId": VIDEO_ID, "title": VIDEO_ID, "origin": "youtube-auto",
        "cues": [{"start": 1, "end": 3.5, "text": "はい"}],
    })
    downloader.extract_info.assert_called_once_with(app.watch_url(VIDEO_ID), download=False)
    assert ytdlp.call_args.args[0]["subtitlesformat"] == "json3"
    assert list(tmp_path.iterdir()) == []


def test_upstream_error_is_safe(monkeypatch):
    for provider in ("fetch_transcript", "fetch_ytdlp"):
        monkeypatch.setattr(app, provider, Mock(side_effect=RuntimeError("private upstream detail")))
    with TestClient(app.app) as client:
        response = client.post(INGEST, headers=AUTH, json={"url": VIDEO_ID})
    assert events(response)[-1] == ("error", {"message": "Could not load Japanese captions."})


def test_cache_evicts_oldest(monkeypatch, tmp_path):
    monkeypatch.setattr(app, "cache_limit", 15)
    old = tmp_path / f"{VIDEO_ID}.json"
    new = tmp_path / "12345678901.json"
    app.write_cache(old, {"a": 1})
    os.utime(old, (1, 1))
    app.write_cache(new, {"a": 2})
    assert list(tmp_path.iterdir()) == [new]


def test_two_concurrent_fetches(monkeypatch):
    started = Barrier(3)
    release = Event()

    def slow_fetch(video_id):
        started.wait(timeout=5)
        assert release.wait(timeout=5)
        return {"videoId": video_id}

    monkeypatch.setattr(app, "load_payload", slow_fetch)
    with TestClient(app.app) as client, ThreadPoolExecutor(2) as executor:
        def post():
            return client.post(INGEST, headers=AUTH, json={"url": VIDEO_ID})

        pending = [executor.submit(post) for _ in range(2)]
        try:
            started.wait(timeout=5)
            assert post().status_code == 429
        finally:
            release.set()
        assert all(result.result(timeout=5).status_code == 200 for result in pending)
