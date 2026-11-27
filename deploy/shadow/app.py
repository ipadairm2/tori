import asyncio
import json
import logging
import math
import os
import re
from hmac import compare_digest
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import BoundedSemaphore, Lock
from urllib.parse import parse_qs, urlsplit

import requests
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from youtube_transcript_api import YouTubeTranscriptApi
from yt_dlp import YoutubeDL

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
log = logging.getLogger(__name__)
video_id_pattern = re.compile(r"[A-Za-z0-9_-]{11}")
fetch_slots = BoundedSemaphore(2)
cache_lock = Lock()
cache_limit = 500 * 1024 * 1024
body_limit = 4096


def extract_id(value):
    if not isinstance(value, str):
        raise ValueError
    value = value.strip()
    if any(char.isspace() for char in value):
        raise ValueError
    if video_id_pattern.fullmatch(value):
        return value
    url = urlsplit(value if "://" in value else f"https://{value}")
    if url.scheme not in {"http", "https"} or url.username is not None or url.port is not None:
        raise ValueError
    host = url.hostname
    path = url.path.rstrip("/").split("/")
    candidate = ""
    if host == "youtu.be" and len(path) == 2:
        candidate = path[1]
    elif host in {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
                  "youtube-nocookie.com", "www.youtube-nocookie.com"}:
        if path == ["", "watch"]:
            ids = parse_qs(url.query, keep_blank_values=True).get("v", [])
            candidate = ids[0] if len(ids) == 1 else ""
        elif len(path) == 3 and path[1] in {"shorts", "embed", "live"}:
            candidate = path[2]
    if not video_id_pattern.fullmatch(candidate):
        raise ValueError
    return candidate


def normalize_cues(rows):
    cues = []
    for start, end, text in rows:
        text = text.strip()
        if text and math.isfinite(end) and 0 <= start < end:
            cues.append({"start": start, "end": end, "text": text})
    cues.sort(key=lambda cue: cue["start"])
    for cue, following in zip(cues, cues[1:]):
        cue["end"] = min(cue["end"], following["start"])
    return [cue for cue in cues if cue["end"] > cue["start"]]


def align_vi(ja, vi):
    first = 0
    for cue in ja:
        while first < len(vi) and vi[first]["end"] <= cue["start"]:
            first += 1
        best = 0
        for i in range(first, len(vi)):
            other = vi[i]
            if other["start"] >= cue["end"]:
                break
            overlap = min(cue["end"], other["end"]) - max(cue["start"], other["start"])
            if overlap > best:
                best = overlap
                cue["vi"] = other["text"]


class TimedSession(requests.Session):
    def request(self, *args, **kwargs):
        kwargs.setdefault("timeout", 10)
        return super().request(*args, **kwargs)


def transcript_cues(track):
    return normalize_cues((line.start, line.start + line.duration, line.text) for line in track.fetch())


def optional_cues(*sources):
    for source in sources:
        try:
            cues = source()
            if cues:
                return cues
        except Exception:
            log.debug("Optional caption source failed", exc_info=True)
    return []


def fetch_transcript(video_id):
    with TimedSession() as session:
        tracks = YouTubeTranscriptApi(http_client=session).list(video_id)
        ja_track = tracks.find_transcript(["ja"])  # 1.x prefers manually created tracks.
        ja = transcript_cues(ja_track)
        if not ja:
            raise ValueError("Empty Japanese transcript")
        vi = optional_cues(
            lambda: transcript_cues(tracks.find_manually_created_transcript(["vi"])),
            lambda: transcript_cues(ja_track.translate("vi")),
        )
        return ja, vi, ja_track.is_generated


def json3_cues(ydl, formats):
    track = next((item for item in formats if item["ext"] == "json3"), None)
    if not track:
        return []
    with ydl.urlopen(track["url"]) as response:
        limit = 16 * 1024 * 1024
        raw = response.read(limit + 1)
        if len(raw) > limit:
            raise ValueError("Caption response too large")
        events = json.loads(raw)["events"]
    return normalize_cues((
        event["tStartMs"] / 1000,
        (event["tStartMs"] + event.get("dDurationMs", 0)) / 1000,
        "".join(segment.get("utf8", "") for segment in event["segs"]),
    ) for event in events if event.get("segs"))


def fetch_ytdlp(video_id):
    with YoutubeDL({
        "skip_download": True, "noplaylist": True, "quiet": True,
        "writesubtitles": True, "writeautomaticsub": True,
        "subtitleslangs": ["ja", "ja-orig", "vi", "vi-ja"], "subtitlesformat": "json3",
        "socket_timeout": 10, "extractor_retries": 0, "ignore_no_formats_error": True,
    }) as ydl:
        info = ydl.extract_info(watch_url(video_id), download=False)
        manual = info.get("subtitles") or {}
        auto = info.get("automatic_captions") or {}
        ja = optional_cues(lambda: json3_cues(ydl, manual.get("ja", [])))
        generated = not ja
        if generated:
            ja = json3_cues(ydl, auto.get("ja-orig") or auto.get("ja", []))
        vi = optional_cues(
            lambda: json3_cues(ydl, manual.get("vi", [])),
            lambda: json3_cues(ydl, auto.get("vi-ja", [])),
            lambda: json3_cues(ydl, auto.get("vi", [])),
        )
        return ja, vi, generated


def watch_url(video_id):
    return f"https://www.youtube.com/watch?v={video_id}"


def fetch_title(video_id):
    try:
        response = requests.get("https://www.youtube.com/oembed", timeout=5,
                                params={"url": watch_url(video_id), "format": "json"})
        response.raise_for_status()
        title = response.json().get("title")
        if isinstance(title, str) and title.strip():
            return title
    except (requests.RequestException, ValueError, AttributeError):
        pass
    return video_id


def write_cache(path, payload):
    data = json.dumps(payload, ensure_ascii=False).encode()
    if len(data) > cache_limit:
        return
    with cache_lock:
        path.parent.mkdir(parents=True, exist_ok=True)
        temp = NamedTemporaryFile(dir=path.parent, delete=False)
        temp_path = Path(temp.name)
        try:
            with temp:
                temp.write(data)
            temp_path.replace(path)
        finally:
            temp_path.unlink(missing_ok=True)
        entries = []
        for entry in path.parent.glob("*.json"):
            if video_id_pattern.fullmatch(entry.stem):
                stat = entry.stat()
                entries.append((stat.st_mtime_ns, stat.st_size, entry))
        total = sum(size for _, size, _ in entries)
        for _, size, entry in sorted(entries):
            if total <= cache_limit:
                break
            entry.unlink()
            total -= size


def load_payload(video_id):
    path = Path(os.getenv("DATA_DIR") or "/data") / f"{video_id}.json"
    try:
        return json.loads(path.read_bytes())
    except (OSError, ValueError):
        pass
    try:
        ja, vi, generated = fetch_transcript(video_id)
    except Exception:
        log.debug("Transcript API failed; trying yt-dlp", exc_info=True)
        ja, vi, generated = fetch_ytdlp(video_id)
    if not ja:
        raise ValueError("No Japanese captions")
    align_vi(ja, vi)
    payload = {
        "videoId": video_id, "title": fetch_title(video_id), "cues": ja,
        "origin": "youtube-auto" if generated else "youtube-manual",
    }
    if any("vi" in cue for cue in ja):
        try:
            write_cache(path, payload)
        except OSError:
            log.warning("Could not update caption cache", exc_info=True)
    return payload


def event(name, data):
    return f"event: {name}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def fetch_event(video_id):
    try:
        return event("ready", load_payload(video_id))
    except Exception:
        log.exception("Caption ingest failed for %s", video_id)
        return event("error", {"message": "Could not load Japanese captions."})
    finally:
        fetch_slots.release()


@app.get("/shadow-api/v1/health")
async def health():
    return {"ok": True}


@app.post("/shadow-api/v1/ingest")
async def ingest(request: Request):
    token = os.getenv("SHADOW_TOKEN")
    if not token:
        raise HTTPException(503, "Caption service unavailable")
    scheme, _, credential = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not compare_digest(credential.encode(), token.encode()):
        raise HTTPException(401, "Unauthorized", headers={"WWW-Authenticate": "Bearer"})
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > body_limit:
            raise HTTPException(400, "Invalid YouTube URL or video id")
        body.extend(chunk)
    try:
        value = json.loads(body)
        video_id = extract_id(value.get("url") if isinstance(value, dict) else None)
    except (ValueError, RecursionError):
        raise HTTPException(400, "Invalid YouTube URL or video id") from None
    if not fetch_slots.acquire(blocking=False):
        raise HTTPException(429, "Caption service busy")

    # Keep the slot until the worker finishes, including after client disconnects.
    try:
        work = asyncio.get_running_loop().run_in_executor(None, fetch_event, video_id)
    except RuntimeError:
        fetch_slots.release()
        raise HTTPException(503, "Caption service unavailable") from None

    async def stream():
        yield event("progress", {"stage": "fetching_captions"})
        yield await asyncio.shield(work)

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
