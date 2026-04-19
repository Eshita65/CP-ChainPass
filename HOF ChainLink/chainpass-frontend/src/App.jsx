import { useState } from 'react'
import Wallet from './components/Wallet'
import Dashboard from './components/Dashboard'
import EventsList from './components/EventsList'
import CreateEvent from './components/CreateEvent'
import BuyTicket from './components/BuyTicket'
import Resale from './components/Resale'
import Review from './components/Review'
import './App.css'

const TABS = [
  { id: 'dashboard', label: '📊 Dashboard' },
  { id: 'events',    label: '🎪 Browse Events' },
  { id: 'create',    label: '➕ Create Event' },
  { id: 'buy',       label: '🎫 Buy Ticket' },
  { id: 'resale',    label: '🔄 Resale' },
  { id: 'reviews',   label: '⭐ Reviews' },
]

const TAB_COMPONENTS = {
  dashboard: Dashboard,
  events:    EventsList,
  create:    CreateEvent,
  buy:       BuyTicket,
  resale:    Resale,
  reviews:   Review,
}

export default function App() {
  const [activeTab, setActiveTab] = useState('events')

  const ActiveComponent = TAB_COMPONENTS[activeTab]
  const currentTab = TABS.find((t) => t.id === activeTab)

  return (
    <div className="app">
      {/* ── Top Header ── */}
      <header className="header">
        <div className="header-inner">
          <span className="logo">
            <span className="logo-icon">⛓</span>
            ChainPass
          </span>
          <Wallet />
        </div>
      </header>

      {/* ── Tab Navigation ── */}
      <nav className="tab-nav" aria-label="Main navigation">
        <div className="tab-nav-inner">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`tab-btn ${activeTab === tab.id ? 'tab-btn--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content ── */}
      <main className="main">
        <div className="page-header">
          <h1 className="page-title">{currentTab.label}</h1>
        </div>
        <ActiveComponent />
      </main>

      <footer className="footer">
        ChainPass · Sepolia Testnet ·{' '}
        <a
          href="https://sepolia.etherscan.io/address/0x448C46b41c7230DD351805AF370B348F02610284"
          target="_blank"
          rel="noopener noreferrer"
          className="footer-link"
        >
          0x448C…0284
        </a>
      </footer>
    </div>
  )
}
