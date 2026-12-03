import { useState } from 'react'
import RubrikManager from './RubrikManager'
import SoalManager from './SoalManager'

const TABS = [
  { id: 'rubrik', label: 'Rubrik Penilaian' },
  { id: 'soal', label: 'Bank Soal' },
]

export default function KeyManagement() {
  const [activeTab, setActiveTab] = useState('rubrik')

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-1 overflow-x-auto overscroll-x-contain" aria-label="Manajemen kunci">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-muted hover:text-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>
      <div role="tabpanel">
        {activeTab === 'rubrik' ? <RubrikManager /> : <SoalManager />}
      </div>
    </div>
  )
}
