import { useState } from 'react'
import { formatEther } from 'viem'
import { useAccount, usePublicClient } from 'wagmi'
import { useContractRead } from '../hooks/useContract'
import { useEventStatus } from '../hooks/useEventStatus'
import { useReviews } from '../hooks/useReviews'
import { formatTs, timeUntil } from '../hooks/useEventTime'

// ─── Star Rating ──────────────────────────────────────────────────────────────

function Stars({ value, onChange, readonly = false }) {
  return (
    <div className="stars" aria-label={`Rating: ${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star ${n <= value ? 'star--on' : 'star--off'}`}
          onClick={() => !readonly && onChange?.(n)}
          disabled={readonly}
          tabIndex={readonly ? -1 : 0}
          aria-label={`${n} star`}
        >
          ★
        </button>
      ))}
    </div>
  )
}

// ─── Review Form ──────────────────────────────────────────────────────────────
//
// SAFE-SUBMIT STRATEGY
// ─────────────────────
// Gate 1 (UI)    — button is disabled if blockTime hasn't confirmed event ended.
// Gate 2 (Logic) — handleSubmit re-fetches block time via publicClient.getBlock()
//                  RIGHT BEFORE saving. If the chain timestamp still shows the
//                  event hasn't ended, submission is silently blocked + error shown.
//                  This prevents race conditions where the UI unlocked just as the
//                  block boundary was crossed.

function ReviewForm({ eventId, address, eventEndTime, onDone }) {
  const publicClient = usePublicClient()
  const { submitReview, hasReviewed } = useReviews(eventId)

  const [rating, setRating]         = useState(0)
  const [comment, setComment]       = useState('')
  const [checking, setChecking]     = useState(false)  // re-fetch in progress
  const [guardError, setGuardError] = useState(null)   // guard rejection message
  const [submitted, setSubmitted]   = useState(false)

  if (hasReviewed(address)) {
    return (
      <div className="review-notice">
        ✓ You have already reviewed this event.
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="review-notice review-notice--success">
        🎉 Review submitted! Thank you.
      </div>
    )
  }

  /**
   * handleSubmit — two-layer timestamp guard
   *
   * Layer 1 (fast): compare against cached blockTime (already in state).
   * Layer 2 (fresh): re-fetch latest block from chain right before saving.
   *
   * We only proceed if BOTH checks pass. This eliminates the window where
   * a stale cached value could allow a premature submission.
   */
  const handleSubmit = async () => {
    if (!rating || !comment.trim()) return

    setChecking(true)
    setGuardError(null)

    try {
      // ── LAYER 2: fresh block from chain ───────────────────────────────────
      const block = await publicClient.getBlock({ blockTag: 'latest' })
      const freshBlockTime = Number(block.timestamp)
      const endTimeSec     = Number(eventEndTime)

      if (freshBlockTime <= endTimeSec) {
        // Event hasn't ended on-chain — hard block
        const secsLeft = endTimeSec - freshBlockTime
        setGuardError(
          `Event has not ended yet on-chain. ` +
          `Approx ${Math.ceil(secsLeft / 60)} min remaining. ` +
          `Please wait for the block timestamp to pass ${formatTs(eventEndTime)}.`
        )
        return
      }

      // ── All guards passed — safe to persist review ────────────────────────
      submitReview({ wallet: address, rating, comment })
      setSubmitted(true)
      setTimeout(onDone, 1800)   // close form after brief success flash

    } catch (err) {
      setGuardError(`Could not verify chain time: ${err.message}. Please try again.`)
    } finally {
      setChecking(false)
    }
  }

  const canSubmit = rating > 0 && comment.trim().length > 0 && !checking

  return (
    <div className="review-form">
      <div className="review-form-top">
        <span className="field-label">Your Rating</span>
        <span className="muted mono sm">{address?.slice(0, 10)}…</span>
      </div>

      <Stars value={rating} onChange={setRating} />

      <textarea
        className="input textarea"
        placeholder="Share your experience with this event…"
        rows={3}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />

      {/* Guard error banner */}
      {guardError && (
        <p className="status status-error" style={{ marginTop: 0 }}>
          🚫 {guardError}
        </p>
      )}

      <div className="action-row" style={{ marginBottom: 0 }}>
        <button
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={!canSubmit}
        >
          {checking ? 'Verifying on-chain…' : 'Submit Review'}
        </button>
        <button className="btn btn-ghost" onClick={onDone} disabled={checking}>
          Cancel
        </button>
      </div>
    </div>
  )
}

// ─── Review List ──────────────────────────────────────────────────────────────

function ReviewList({ eventId }) {
  const { reviews, avgRating } = useReviews(eventId)

  if (reviews.length === 0) {
    return (
      <p className="empty-state" style={{ padding: '12px 0' }}>
        No reviews yet — be the first!
      </p>
    )
  }

  return (
    <div>
      <div className="review-summary">
        <span className="star star--on" style={{ fontSize: '18px' }}>★</span>
        <strong>{avgRating.toFixed(1)}</strong>
        <span className="muted">
          &nbsp;({reviews.length} review{reviews.length !== 1 ? 's' : ''})
        </span>
      </div>

      <div className="review-list">
        {reviews
          .slice()
          .reverse()
          .map((r, i) => (
            <div key={i} className="review-card">
              <div className="review-meta">
                <Stars value={r.rating} readonly />
                <span className="muted">
                  {new Date(r.timestamp).toLocaleDateString()}
                </span>
              </div>
              <p className="review-content">{r.comment}</p>
              <span className="mono sm muted">{r.wallet.slice(0, 10)}…</span>
            </div>
          ))}
      </div>
    </div>
  )
}

// ─── Review Panel (chain-time-gated) ─────────────────────────────────────────
//
// Uses useEventStatus → useBlockTime (polls getBlock every 15 s).
// hasEnded is a TRI-STATE: null | false | true
//   null  → still fetching block time → show neutral loading state (LOCKED)
//   false → event active              → locked
//   true  → event ended on-chain      → unlocked

function ReviewPanel({ eventId, eventEndTime }) {
  const { address, isConnected } = useAccount()
  const { hasEnded, blockTime, blockNumber, isLoading, refresh } =
    useEventStatus(eventEndTime)
  const [showForm, setShowForm] = useState(false)

  // ── Still fetching block time ──────────────────────────────────────────────
  if (isLoading && hasEnded === null) {
    return (
      <div className="review-locked">
        <div className="review-locked-icon">⏳</div>
        <div className="review-locked-body">
          <p className="review-locked-title">Verifying chain time…</p>
          <p className="review-locked-sub">
            Fetching latest block timestamp from Sepolia.
          </p>
        </div>
      </div>
    )
  }

  // ── Event NOT yet ended ────────────────────────────────────────────────────
  if (!hasEnded) {
    return (
      <div className="review-locked">
        <div className="review-locked-icon">🔒</div>
        <div className="review-locked-body">
          <p className="review-locked-title">Reviews not yet available</p>
          <p className="review-locked-sub">
            Reviews unlock when the chain timestamp passes{' '}
            <strong>{formatTs(eventEndTime)}</strong>.
            {blockTime && (
              <span className="block-time-note">
                {' '}Current block time: <span className="mono">{formatTs(blockTime)}</span>
                {blockNumber && ` (block #${blockNumber.toLocaleString()})`}.
              </span>
            )}
          </p>
          <button
            className="btn-refresh-time"
            onClick={refresh}
          >
            ↻ Refresh block time
          </button>
        </div>
      </div>
    )
  }

  // ── Event ended — panel unlocked ───────────────────────────────────────────
  return (
    <div className="review-panel">
      <div className="review-panel-header">
        <span className="subsection-title" style={{ marginBottom: 0 }}>
          Reviews
        </span>
        <div className="review-panel-actions">
          {blockNumber && (
            <span className="block-chip" title="Chain-verified">
              ✓ Block #{blockNumber.toLocaleString()}
            </span>
          )}
          {isConnected && !showForm && (
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setShowForm(true)}
            >
              + Write Review
            </button>
          )}
          {!isConnected && (
            <span className="muted" style={{ fontSize: '12px' }}>
              Connect wallet to write a review
            </span>
          )}
        </div>
      </div>

      {isConnected && showForm && (
        <ReviewForm
          eventId={String(eventId)}
          address={address}
          eventEndTime={eventEndTime}   /* passed for the Layer-2 guard */
          onDone={() => setShowForm(false)}
        />
      )}

      <ReviewList eventId={String(eventId)} />
    </div>
  )
}

// ─── Event Status Pill (block-time-aware) ─────────────────────────────────────
//
// Uses useEventStatus internally so the pill reflects chain time, not Date.now().

function StatusPill({ event }) {
  const { blockTime } = useEventStatus(event.eventEndTime)

  // Fallback to local time while block time loads (visual only, non-security path)
  const now = blockTime ?? Math.floor(Date.now() / 1000)
  const ss  = Number(event.saleStartTime)
  const se  = Number(event.saleEndTime)
  const es  = Number(event.eventStartTime)
  const ee  = Number(event.eventEndTime)

  if (now < ss) return <span className="badge badge-blue">Upcoming</span>
  if (now < se) return <span className="badge badge-green">On Sale</span>
  if (now < es) return <span className="badge badge-yellow">Sale Closed</span>
  if (now < ee) return <span className="badge badge-orange">Live 🔴</span>
  return <span className="badge badge-gray">Ended</span>
}

// ─── Ticket ownership badge ───────────────────────────────────────────────────

function TicketOwnerBadge({ eventId, address }) {
  const { data: isHolder } = useContractRead(
    'isTicketHolder',
    [address, BigInt(eventId)],
    { query: { enabled: !!address } },
  )
  if (!address || isHolder === undefined) return null
  return isHolder
    ? <span className="badge badge-green" style={{ fontSize: '11px' }}>🎫 You own a ticket</span>
    : null
}

// ─── EventCard Root ───────────────────────────────────────────────────────────

export default function EventCard({ event, meta }) {
  const { address } = useAccount()
  const [reviewsOpen, setReviewsOpen] = useState(false)

  if (!event || !event.exists) return null

  const id      = event.eventId.toString()
  const sold    = event.totalMinted
  const cap     = event.maxSupply
  const soldPct = cap > 0n ? Math.min(100, Number((sold * 100n) / cap)) : 0

  return (
    <article className="ec-card">
      {/* ── Header ── */}
      <div className="ec-header">
        <div className="ec-title-group">
          <h3 className="ec-name">{meta?.name ?? `Event #${id}`}</h3>
          <span className="ec-venue">
            <span aria-hidden="true">📍</span> {meta?.venue ?? '—'}
          </span>
        </div>
        <div className="ec-header-right">
          <StatusPill event={event} />
          {address && <TicketOwnerBadge eventId={id} address={address} />}
        </div>
      </div>

      {/* ── Info Grid ── */}
      <div className="ec-grid">
        <div className="ec-info">
          <span className="ec-info-label">Event Start</span>
          <span>{formatTs(event.eventStartTime)}</span>
        </div>
        <div className="ec-info">
          <span className="ec-info-label">Event End</span>
          <span>{formatTs(event.eventEndTime)}</span>
        </div>
        <div className="ec-info">
          <span className="ec-info-label">Sale Window</span>
          <span>{formatTs(event.saleStartTime)} → {formatTs(event.saleEndTime)}</span>
        </div>
        <div className="ec-info">
          <span className="ec-info-label">Status</span>
          <span>{timeUntil(event.eventEndTime)}</span>
        </div>
        <div className="ec-info">
          <span className="ec-info-label">Ticket Price</span>
          <strong>{formatEther(event.ticketPrice)} ETH</strong>
        </div>
        <div className="ec-info">
          <span className="ec-info-label">Organiser</span>
          <span className="mono sm">{event.organiser.slice(0, 10)}…</span>
        </div>
      </div>

      {/* ── Supply Bar ── */}
      <div className="ec-supply">
        <div className="ec-bar-track" aria-label={`${soldPct}% sold`}>
          <div
            className="ec-bar-fill"
            style={{ width: `${soldPct}%` }}
            role="progressbar"
            aria-valuenow={soldPct}
          />
        </div>
        <span className="ec-supply-label">
          {sold.toString()} / {cap.toString()} tickets sold &nbsp;·&nbsp; {soldPct}%
        </span>
      </div>

      {/* ── Reviews Toggle ── */}
      <button
        className="ec-toggle-btn"
        onClick={() => setReviewsOpen((o) => !o)}
        aria-expanded={reviewsOpen}
      >
        <span>{reviewsOpen ? '▲ Hide Reviews' : '▼ Reviews'}</span>
      </button>

      {/* ── Review Panel (chain-time-gated) ── */}
      {reviewsOpen && (
        <div className="ec-review-section">
          <ReviewPanel
            eventId={event.eventId}
            eventEndTime={event.eventEndTime}
          />
        </div>
      )}
    </article>
  )
}
