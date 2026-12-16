import { useState } from 'react';
import { useData } from './lib/store';
import Dashboard from './components/Dashboard';
import Transactions from './components/Transactions';
import Investments from './components/Investments';
import NetWorth from './components/NetWorth';
import ImportPage from './components/ImportPage';
import Settings from './components/Settings';

const TABS = ['Dashboard', 'Transactions', 'Investments', 'Net worth', 'Import', 'Settings'] as const;
type Tab = (typeof TABS)[number];

export default function App() {
  const data = useData();
  const [tab, setTab] = useState<Tab>(data.entries.length ? 'Dashboard' : 'Import');
  return (
    <div className="app">
      <header className="top">
        <h1>Money Tracker</h1>
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </nav>
      </header>
      {tab === 'Dashboard' && <Dashboard data={data} goTo={setTab} />}
      {tab === 'Transactions' && <Transactions data={data} />}
      {tab === 'Investments' && <Investments data={data} />}
      {tab === 'Net worth' && <NetWorth data={data} />}
      {tab === 'Import' && <ImportPage data={data} onDone={() => setTab('Dashboard')} />}
      {tab === 'Settings' && <Settings />}
    </div>
  );
}
