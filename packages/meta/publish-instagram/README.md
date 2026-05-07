# @ssa/meta-publish-instagram

Instagram Business publishing service. Implements the **two-step
container/publish flow** with bounded polling for media-processing.

Phase 2 ships the request/result shapes, polling configuration, and a stub
service. Phase 4 wires up the real `media` + `media_publish` calls plus the
poll loop with `IG_PUBLISH_POLL_INTERVAL_MS` / `IG_PUBLISH_MAX_WAIT_MS`.
