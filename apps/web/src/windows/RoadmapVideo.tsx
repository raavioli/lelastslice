// The lecture video in the Roadmap window (docs/specs/episode-pages.md, "Video first lecture"): a lecture read as
// pages has no video of its own, so the player sits here, above the seasons, beside the episode list. It is drawn
// only while a lecture of this course is open as pages and the Episode window has published its video; with nothing
// published, another course, or the lecture read by scrolling, it draws nothing and the Roadmap is as it was.
import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { videoUrls } from '../episode/api'
import { EpisodeVideo } from '../episode/EpisodeVideo'
import { takeWatch, usePublishedVideo, useWatchPending, type PublishedVideo } from '../episode/lectureVideo'
import { useWindows } from './WindowsProvider'
import './roadmap-video.css'

export function RoadmapVideo({ course }: { course: string }) {
  const w = useWindows()
  const published = usePublishedVideo()
  // The Roadmap is out of sight when it is minimised or, on a phone, behind the front window: sound with no control in
  // sight must stop.
  const hidden = w.state.wins.course.minimised || (w.sheet && w.front !== 'course')
  if (published === null || published.course !== course /* rule: panel-only-for-the-roadmaps-course */) return null
  return <Panel video={published} hidden={hidden} />
}

function Panel({ video, hidden }: { video: PublishedVideo; hidden: boolean }) {
  const asked = useWatchPending()
  const id = useId()
  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!hidden) return
    const v = section.current?.querySelector('video')
    if (v && !v.paused) v.pause() // rule: hidden-video-pauses
  }, [hidden])

  // "Watch the video in the Roadmap" brings the Roadmap forward; once the player is in view it takes focus. A window
  // that is still hidden (a sheet on its way to the front) tries again when it shows. The window opening takes focus
  // itself only when focus is not already inside it, so this comes first.
  useEffect(() => {
    if (!asked || hidden) return
    const v = section.current?.querySelector('video')
    if (!v) {
      section.current?.querySelector<HTMLElement>('[role="status"]')?.focus() // rule: no-video-focuses-the-failure-line: the learner pressed Watch, so the line that says why is what they land on
      takeWatch() // rule: no-video-clears-the-watch-request: the player failed, so nothing waits to be focused
      return
    }
    v.focus() // rule: watch-button-focuses-the-player
    takeWatch() // rule: tried-focus-clears-the-watch-request: focus was tried, so a later show must not try again and steal it
  }, [asked, hidden])

  // A panel that goes while focus is inside it (the lecture changed mode, or its window closed) must not drop focus
  // out of the window: it goes to the Roadmap's heading. Nothing is announced; the learner was in the other window.
  // The cleanup of an unmounting component runs before its elements leave the page.
  useLayoutEffect(() => {
    const el = section.current
    if (!el) return
    return () => {
      if (!el.contains(document.activeElement)) return
      el.closest('.course-win')?.querySelector<HTMLElement>('.win-heading')?.focus({ preventScroll: true }) // rule: panel-gone-focus-goes-to-the-heading
    }
  }, [])

  return (
    <section ref={section} className="roadmap-video no-print" aria-labelledby={id}>
      <h4 id={id}>Lecture video</h4>
      <p className="win-sub">{video.title}</p>
      <EpisodeVideo title={video.title} {...videoUrls({ course: video.course, episode: video.episode })} durationSeconds={video.durationSeconds} />
    </section>
  )
}
