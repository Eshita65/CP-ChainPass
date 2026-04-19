import { useState } from 'react'
import { parseEther } from 'viem'
import { useAccount } from 'wagmi'
import { useContractWrite } from '../hooks/useContract'
import StatusMessage from './StatusMessage'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const INITIAL_FORM = {
  name: '',
  venue: '',
  ticketPrice: '',
  maxSupply: '',
  saleStartTime: '',
  saleEndTime: '',
  eventStartTime: '',
  eventEndTime: '',
  stakeEth: '',
}

/** Convert a datetime-local string to a Unix BigInt timestamp */
const toTs = (s) => BigInt(Math.floor(new Date(s).getTime() / 1000))

/** Minimal form validity check */
const isFormReady = (f) =>
  f.name && f.venue && f.ticketPrice && f.maxSupply &&
  f.saleStartTime && f.saleEndTime && f.eventStartTime &&
  f.eventEndTime && f.stakeEth

// ─── Field Component ──────────────────────────────────────────────────────────

function Field({ label, hint, children }) {
  return (
    <div className="form-group">
      <label className="field-label">{label}</label>
      {hint && <span className="field-hint">{hint}</span>}
      {children}
    </div>
  )
}

// ─── CreateEvent ──────────────────────────────────────────────────────────────

export default function CreateEvent() {
  const { isConnected } = useAccount()
  const [form, setForm] = useState(INITIAL_FORM)

  const { write, hash, isPending, isConfirming, isConfirmed, error, reset } =
    useContractWrite()

  if (!isConnected)
    return <p className="connect-prompt">Connect your wallet to create events.</p>

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = () => {
    const params = {
      name: form.name,
      venue: form.venue,
      ticketPrice: parseEther(form.ticketPrice),
      maxSupply: BigInt(form.maxSupply),
      saleStartTime: toTs(form.saleStartTime),
      saleEndTime: toTs(form.saleEndTime),
      eventStartTime: toTs(form.eventStartTime),
      eventEndTime: toTs(form.eventEndTime),
    }
    // msg.value = organiser stake
    write('createEvent', [params], parseEther(form.stakeEth))
  }

  const ready = isFormReady(form)
  const busy = isPending || isConfirming

  return (
    <div className="section-content">
      <div className="form-grid">
        <Field label="Event Name">
          <input
            name="name"
            id="create-name"
            className="input"
            placeholder="e.g. ETH Mumbai 2025"
            value={form.name}
            onChange={handle}
          />
        </Field>

        <Field label="Venue">
          <input
            name="venue"
            id="create-venue"
            className="input"
            placeholder="e.g. BKC Convention Centre"
            value={form.venue}
            onChange={handle}
          />
        </Field>

        <Field label="Ticket Price" hint="ETH">
          <input
            name="ticketPrice"
            id="create-ticketPrice"
            className="input"
            type="number"
            step="0.001"
            min="0"
            placeholder="0.01"
            value={form.ticketPrice}
            onChange={handle}
          />
        </Field>

        <Field label="Max Supply">
          <input
            name="maxSupply"
            id="create-maxSupply"
            className="input"
            type="number"
            min="1"
            placeholder="500"
            value={form.maxSupply}
            onChange={handle}
          />
        </Field>

        <Field label="Sale Starts">
          <input
            name="saleStartTime"
            id="create-saleStart"
            className="input"
            type="datetime-local"
            value={form.saleStartTime}
            onChange={handle}
          />
        </Field>

        <Field label="Sale Ends">
          <input
            name="saleEndTime"
            id="create-saleEnd"
            className="input"
            type="datetime-local"
            value={form.saleEndTime}
            onChange={handle}
          />
        </Field>

        <Field label="Event Starts">
          <input
            name="eventStartTime"
            id="create-eventStart"
            className="input"
            type="datetime-local"
            value={form.eventStartTime}
            onChange={handle}
          />
        </Field>

        <Field label="Event Ends">
          <input
            name="eventEndTime"
            id="create-eventEnd"
            className="input"
            type="datetime-local"
            value={form.eventEndTime}
            onChange={handle}
          />
        </Field>

        <Field
          label="Organiser Stake (msg.value)"
          hint="ETH — held by contract, returned after event"
        >
          <input
            name="stakeEth"
            id="create-stake"
            className="input span-2"
            type="number"
            step="0.001"
            min="0"
            placeholder="0.05"
            value={form.stakeEth}
            onChange={handle}
          />
        </Field>
      </div>

      <div className="action-row">
        <button
          id="btn-create-event"
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={!ready || busy}
        >
          {busy ? 'Creating Event…' : 'Create Event'}
        </button>
        {(isConfirmed || error) && (
          <button className="btn btn-ghost" onClick={() => { reset(); setForm(INITIAL_FORM) }}>
            Reset Form
          </button>
        )}
      </div>

      <StatusMessage
        hash={hash}
        isPending={isPending}
        isConfirming={isConfirming}
        isConfirmed={isConfirmed}
        error={error}
      />
    </div>
  )
}
